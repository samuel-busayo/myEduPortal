import type { PortalSessionState } from "./auth";
import { uniportSyncEngine } from "./offlineSync";
import { portalFetch } from "./portalApi";
import { PORTAL_ENDPOINTS } from "./portalEndpoints";
import { mutateVaultSnapshot, resolveTempId } from "./portalQueryStore";

const adminTempMutationMap = new Map<string, string>();

export function containsOfflineTempId(val: unknown): boolean {
    if (!val) return false;
    if (typeof val === "string") {
        return val.startsWith("offline_");
    }
    if (Array.isArray(val)) {
        return val.some((x) => containsOfflineTempId(x));
    }
    if (typeof val === "object") {
        return Object.values(val as Record<string, unknown>).some((v) =>
            containsOfflineTempId(v)
        );
    }
    return false;
}

function findFirstDependentMutationId(val: unknown): string | null {
    if (!val) return null;
    if (typeof val === "string") {
        return val.startsWith("offline_") ? adminTempMutationMap.get(val) ?? null : null;
    }
    if (Array.isArray(val)) {
        for (const x of val) {
            const found = findFirstDependentMutationId(x);
            if (found) return found;
        }
        return null;
    }
    if (typeof val === "object") {
        for (const v of Object.values(val as Record<string, unknown>)) {
            const found = findFirstDependentMutationId(v);
            if (found) return found;
        }
    }
    return null;
}

function makeTempId(prefix: string): string {
    return `offline_${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

export async function executeAdminMutationWithOffline(params: {
    session: PortalSessionState;
    campusId?: string;
    payload: Record<string, any>;
    attachmentBlobIds?: string[];
}): Promise<any> {
    const { session, campusId, payload, attachmentBlobIds } = params;
    const effectiveCampus = campusId || session.activeCampusId || session.user.schoolId || "default";
    const adminScope = `admin:${session.user.id}:${effectiveCampus}`;
    const action = String(payload.action || "").toUpperCase();
    const onlineNow = typeof navigator === "undefined" || navigator.onLine !== false;
    const hasTempRef = containsOfflineTempId(payload);

    const onlineOnlyActions = new Set([
        "DELETE_TEACHER",
        "DELETE_ADMIN",
        "TERMINATE_TEACHER",
        "SUSPEND_TEACHER",
        "REINSTATE_TEACHER",
        "FORCE_SIGNOUT_TEACHER",
        "TERMINATE_ADMIN",
        "SUSPEND_ADMIN",
        "REINSTATE_ADMIN",
        "FORCE_SIGNOUT_ADMIN",
        "UPDATE_OFFLINE_POLICY",
    ]);

    if (!onlineNow && onlineOnlyActions.has(action)) {
        throw new Error(
            "Personnel lifecycle termination, suspension, handover, and offline security policy changes require an active internet connection."
        );
    }

    if (onlineNow && !hasTempRef && (!attachmentBlobIds || attachmentBlobIds.length === 0)) {
        return portalFetch<any>(PORTAL_ENDPOINTS.ADMIN_ACTIONS({ campusId }), {
            method: "POST",
            token: session.token,
            campusId,
            body: JSON.stringify({ campusId, ...payload }),
        });
    }

    const tempKindMap: Record<string, string> = {
        CREATE_STUDENT: "stu",
        CREATE_TEACHER: "tch",
        CREATE_ADMIN: "adm",
        CREATE_CLASS: "cls",
        CREATE_ARM: "arm",
        CREATE_SUBJECT: "sub",
        CREATE_SESSION: "ses",
        CREATE_TERM: "trm",
        CREATE_MOCK: "mck",
        CREATE_COMMENT_CATEGORY: "cat",
        CREATE_COMMENT_TEMPLATE: "tpl",
        CREATE_BILLS_BATCH: "bil",
        DUPLICATE_BILL: "bil",
        CREATE_ANNOUNCEMENT: "ann",
    };

    const tempPrefix = tempKindMap[action];
    const clientTempId = tempPrefix ? makeTempId(tempPrefix) : null;
    const dependsOnMutationId = findFirstDependentMutationId(payload);

    // Build synthetic return structure & optimistic SQLite updates
    let syntheticResult: any = { success: true, queuedOffline: true };
    const snapshotPatches: Array<{ scope: string; key: string }> = [
        { scope: adminScope, key: "bootstrap" },
    ];

    if (action === "CREATE_STUDENT") {
        const tempAdm = `PENDING-${String(Date.now()).slice(-4)}`;
        let optimisticStudent: any = {
            id: clientTempId!,
            pendingSync: true,
            admissionNumber: tempAdm,
            firstName: payload.firstName,
            lastName: payload.lastName,
            middleName: payload.middleName || null,
            gender: payload.gender || "Male",
            status: "ACTIVE",
            classId: payload.classId,
            classArmId: payload.classArmId || null,
            parentName: payload.parentName || "",
            parentPhone: payload.parentPhone || "",
            parentEmail: payload.parentEmail || null,
            address: payload.address || null,
            parentAddress: payload.parentAddress || null,
            dateOfBirth: payload.dateOfBirth || null,
            user: { email: payload.email || `${tempAdm.toLowerCase()}@pending.local` },
        };
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) => {
            if (!prev) return prev;
            const cls = (prev.classes || []).find((c: any) => c.id === payload.classId);
            const arm = cls?.arms?.find((a: any) => a.id === payload.classArmId) || null;
            optimisticStudent = {
                ...optimisticStudent,
                class: cls ? { id: cls.id, name: cls.name } : undefined,
                classArm: arm ? { id: arm.id, name: arm.name } : null,
            };
            return {
                ...prev,
                students: [optimisticStudent, ...(prev.students || [])],
            };
        });
        syntheticResult = {
            student: optimisticStudent,
            tempPassword: "Pending Sync",
            queuedOffline: true,
        };
    } else if (action === "DELETE_STUDENT") {
        const targetId = resolveTempId(payload.studentId) || payload.studentId;
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
            prev
                ? {
                      ...prev,
                      students: (prev.students || []).filter((s: any) => s.id !== targetId),
                  }
                : prev
        );
    } else if (action === "BULK_REMOVE_STUDENTS") {
        const idSet = new Set<string>(payload.studentIds || []);
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
            prev
                ? {
                      ...prev,
                      students: (prev.students || []).filter((s: any) => !idSet.has(s.id)),
                  }
                : prev
        );
        syntheticResult = { removedCount: idSet.size, queuedOffline: true };
    } else if (action === "CREATE_TEACHER") {
        const optimisticTeacher: any = {
            id: clientTempId!,
            pendingSync: true,
            name: payload.name,
            email: payload.email,
            phone: payload.phone || null,
            gender: payload.gender || null,
            address: payload.address || null,
            classTeachers: [],
            subjects: [],
            user: {
                id: `offline_u_${Date.now()}`,
                name: payload.name,
                email: payload.email,
            },
        };
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
            prev
                ? { ...prev, teachers: [optimisticTeacher, ...(prev.teachers || [])] }
                : prev
        );
        syntheticResult = {
            teacher: optimisticTeacher,
            tempPassword: "Pending Sync",
            queuedOffline: true,
        };
    } else if (action === "UPDATE_TEACHER") {
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
            prev
                ? {
                      ...prev,
                      teachers: (prev.teachers || []).map((t: any) =>
                          t.id === payload.teacherId ? { ...t, ...payload } : t
                      ),
                  }
                : prev
        );
    } else if (action === "DELETE_TEACHER") {
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
            prev
                ? {
                      ...prev,
                      teachers: (prev.teachers || []).filter((t: any) => t.id !== payload.teacherId),
                  }
                : prev
        );
    } else if (action === "ASSIGN_CLASS_TEACHER" || action === "REPLACE_CLASS_TEACHER") {
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) => {
            if (!prev) return prev;
            const cls = (prev.classes || []).find((c: any) => c.id === payload.classId);
            const arm = cls?.arms?.find((a: any) => a.id === payload.classArmId) || null;
            return {
                ...prev,
                teachers: (prev.teachers || []).map((t: any) => {
                    if (t.id !== payload.teacherId) return t;
                    const existing = t.classTeachers || [];
                    const filtered = existing.filter(
                        (ct: any) =>
                            !(ct.classId === payload.classId && (ct.classArmId || null) === (payload.classArmId || null))
                    );
                    return {
                        ...t,
                        classTeachers: [
                            ...filtered,
                            {
                                id: makeTempId("ct"),
                                classId: payload.classId,
                                classArmId: payload.classArmId || null,
                                class: cls ? { id: cls.id, name: cls.name } : undefined,
                                classArm: arm ? { id: arm.id, name: arm.name } : null,
                            },
                        ],
                    };
                }),
            };
        });
    } else if (action === "REMOVE_CLASS_TEACHER") {
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
            prev
                ? {
                      ...prev,
                      teachers: (prev.teachers || []).map((t: any) => ({
                          ...t,
                          classTeachers: (t.classTeachers || []).filter(
                              (ct: any) => ct.id !== payload.classTeacherId
                          ),
                      })),
                  }
                : prev
        );
    } else if (action === "REMOVE_TEACHER_SUBJECT") {
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
            prev
                ? {
                      ...prev,
                      teachers: (prev.teachers || []).map((t: any) => ({
                          ...t,
                          subjects: (t.subjects || []).filter(
                              (ts: any) => ts.id !== payload.assignmentId
                          ),
                      })),
                  }
                : prev
        );
    } else if (action === "CREATE_ADMIN") {
        snapshotPatches.push({ scope: adminScope, key: "admins" });
        const optimisticAdmin = {
            id: `offline_u_${Date.now()}`,
            adminProfileId: clientTempId!,
            pendingSync: true,
            name: payload.name,
            email: payload.email,
            roleTitle: payload.roleTitle || "Administrator",
            isApproved: true,
            mustChangePassword: true,
            createdAt: new Date().toISOString(),
        };
        await mutateVaultSnapshot<any>(adminScope, "admins", (prev) =>
            prev ? { ...prev, admins: [optimisticAdmin, ...(prev.admins || [])] } : { admins: [optimisticAdmin], isMultiCampus: false }
        );
        syntheticResult = {
            tempPassword: payload.password || "Pending Sync",
            isApproved: true,
            queuedOffline: true,
        };
    } else if (action === "DELETE_ADMIN") {
        snapshotPatches.push({ scope: adminScope, key: "admins" });
        await mutateVaultSnapshot<any>(adminScope, "admins", (prev) =>
            prev ? { ...prev, admins: (prev.admins || []).filter((a: any) => a.id !== payload.userId) } : prev
        );
    } else if (action === "DELETE_PARENT") {
        snapshotPatches.push({ scope: adminScope, key: "parents" });
        await mutateVaultSnapshot<any>(adminScope, "parents", (prev) =>
            prev
                ? {
                      ...prev,
                      parents: (prev.parents || []).filter(
                          (p: any) => p.id !== payload.parentProfileId
                      ),
                  }
                : prev
        );
    } else if (action === "UNLINK_STUDENT_FROM_PARENT") {
        snapshotPatches.push({ scope: adminScope, key: "parents" });
        await mutateVaultSnapshot<any>(adminScope, "parents", (prev) =>
            prev
                ? {
                      ...prev,
                      parents: (prev.parents || []).map((p: any) => ({
                          ...p,
                          students: (p.students || []).filter(
                              (s: any) => s.id !== payload.studentId
                          ),
                      })),
                  }
                : prev
        );
    } else if (action === "CREATE_SESSION") {
        const nextSess = {
            id: clientTempId!,
            pendingSync: true,
            name: payload.name,
            isActive: false,
            terms: [],
        };
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
            prev ? { ...prev, sessions: [nextSess, ...(prev.sessions || [])] } : prev
        );
    } else if (action === "SET_ACTIVE_SESSION") {
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
            prev
                ? {
                      ...prev,
                      sessions: (prev.sessions || []).map((s: any) => ({
                          ...s,
                          isActive: s.id === payload.sessionId,
                      })),
                      selectedSessionId: payload.sessionId,
                  }
                : prev
        );
    } else if (action === "DELETE_SESSION") {
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
            prev
                ? {
                      ...prev,
                      sessions: (prev.sessions || []).filter((s: any) => s.id !== payload.sessionId),
                  }
                : prev
        );
    } else if (action === "CREATE_TERM") {
        const nextTerm = {
            id: clientTempId!,
            pendingSync: true,
            name: payload.name,
            sessionId: payload.sessionId,
            isActive: false,
        };
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
            prev
                ? {
                      ...prev,
                      sessions: (prev.sessions || []).map((s: any) =>
                          s.id === payload.sessionId
                              ? { ...s, terms: [...(s.terms || []), nextTerm] }
                              : s
                      ),
                  }
                : prev
        );
    } else if (action === "SET_ACTIVE_TERM") {
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
            prev
                ? {
                      ...prev,
                      selectedTermId: payload.termId,
                      sessions: (prev.sessions || []).map((s: any) => ({
                          ...s,
                          terms: (s.terms || []).map((t: any) => ({
                              ...t,
                              isActive: t.id === payload.termId,
                          })),
                      })),
                  }
                : prev
        );
    } else if (action === "DELETE_TERM") {
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
            prev
                ? {
                      ...prev,
                      sessions: (prev.sessions || []).map((s: any) => ({
                          ...s,
                          terms: (s.terms || []).filter((t: any) => t.id !== payload.termId),
                      })),
                  }
                : prev
        );
    } else if (action === "CREATE_CLASS") {
        const nextCls = {
            id: clientTempId!,
            pendingSync: true,
            name: payload.name,
            status: "ACTIVE",
            arms: [],
            subjects: [],
            _count: { students: 0 },
        };
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
            prev ? { ...prev, classes: [...(prev.classes || []), nextCls] } : prev
        );
    } else if (action === "UPDATE_CLASS" || action === "TOGGLE_CLASS_STATUS") {
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
            prev
                ? {
                      ...prev,
                      classes: (prev.classes || []).map((c: any) =>
                          c.id === payload.classId
                              ? {
                                    ...c,
                                    ...(payload.name ? { name: payload.name } : {}),
                                    ...(action === "TOGGLE_CLASS_STATUS"
                                        ? {
                                              status:
                                                  c.status === "INACTIVE" ? "ACTIVE" : "INACTIVE",
                                          }
                                        : {}),
                                }
                              : c
                      ),
                  }
                : prev
        );
    } else if (action === "DELETE_CLASS") {
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
            prev
                ? {
                      ...prev,
                      classes: (prev.classes || []).filter((c: any) => c.id !== payload.classId),
                  }
                : prev
        );
    } else if (action === "CREATE_ARM") {
        const nextArm = {
            id: clientTempId!,
            pendingSync: true,
            name: payload.name,
            classId: payload.classId,
        };
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
            prev
                ? {
                      ...prev,
                      classes: (prev.classes || []).map((c: any) =>
                          c.id === payload.classId
                              ? { ...c, arms: [...(c.arms || []), nextArm] }
                              : c
                      ),
                  }
                : prev
        );
    } else if (action === "CREATE_SUBJECT") {
        const newSub = {
            id: clientTempId!,
            pendingSync: true,
            name: payload.name,
            status: "ACTIVE",
            classId: payload.classId || payload.placements?.[0]?.classId,
        };
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
            prev
                ? { ...prev, allSubjects: [newSub, ...(prev.allSubjects || [])] }
                : prev
        );
    } else if (action === "CREATE_BILLS_BATCH" || action === "DUPLICATE_BILL") {
        const cIds: string[] = Array.isArray(payload.classIds)
            ? payload.classIds
            : Array.isArray(payload.targetClassIds)
              ? payload.targetClassIds
              : payload.classId
                ? [payload.classId]
                : [];
        const totalAmt = Array.isArray(payload.items)
            ? payload.items.reduce((s: number, it: any) => s + Number(it.amount || 0), 0)
            : 0;
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) => {
            if (!prev) return prev;
            const createdBills = cIds.map((cid, idx) => {
                const cls = (prev.classes || []).find((c: any) => c.id === cid);
                return {
                    id: idx === 0 && clientTempId ? clientTempId : makeTempId("bil"),
                    pendingSync: true,
                    title: payload.title || "Fee Bill",
                    description: payload.description || null,
                    classId: cid,
                    class: cls ? { id: cls.id, name: cls.name } : undefined,
                    term: prev.activeTerm,
                    session: prev.activeSession,
                    status: payload.status || "DRAFT",
                    totalAmount: totalAmt,
                    items: payload.items || [],
                };
            });
            return { ...prev, bills: [...createdBills, ...(prev.bills || [])] };
        });
        syntheticResult = { countCreated: Math.max(1, cIds.length), queuedOffline: true };
    } else if (action === "PUBLISH_ALL_BILLS") {
        let count = 0;
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) => {
            if (!prev) return prev;
            return {
                ...prev,
                bills: (prev.bills || []).map((b: any) => {
                    if (b.status === "DRAFT" && (b.items?.length || 0) > 0) {
                        count += 1;
                        return { ...b, status: "PUBLISHED" };
                    }
                    return b;
                }),
            };
        });
        syntheticResult = { publishedCount: count, queuedOffline: true };
    } else if (action === "DELETE_BILL") {
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
            prev
                ? { ...prev, bills: (prev.bills || []).filter((b: any) => b.id !== payload.billId) }
                : prev
        );
    } else if (action === "CREATE_ANNOUNCEMENT") {
        const nextNotice = {
            id: clientTempId!,
            pendingSync: true,
            title: payload.title,
            content: payload.content,
            targets: payload.targets || [],
            createdAt: new Date().toISOString(),
        };
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
            prev
                ? { ...prev, announcements: [nextNotice, ...(prev.announcements || [])] }
                : prev
        );
        syntheticResult = { announcement: nextNotice, queuedOffline: true };
    } else if (action === "DELETE_ANNOUNCEMENT") {
        await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
            prev
                ? {
                      ...prev,
                      announcements: (prev.announcements || []).filter(
                          (a: any) => a.id !== payload.messageId
                      ),
                  }
                : prev
        );
    } else if (action === "CREATE_COMMENT_CATEGORY") {
        snapshotPatches.push({ scope: adminScope, key: "comments" });
        const cat = {
            id: clientTempId!,
            pendingSync: true,
            name: payload.name,
            commenterName: payload.commenterName || null,
            isActive: true,
            templates: [],
        };
        await mutateVaultSnapshot<any>(adminScope, "comments", (prev) =>
            prev
                ? { ...prev, categories: [...(prev.categories || []), cat] }
                : { categories: [cat] }
        );
        syntheticResult = { category: cat, queuedOffline: true };
    } else if (action === "TOGGLE_COMMENT_CATEGORY") {
        snapshotPatches.push({ scope: adminScope, key: "comments" });
        await mutateVaultSnapshot<any>(adminScope, "comments", (prev) =>
            prev
                ? {
                      ...prev,
                      categories: (prev.categories || []).map((c: any) =>
                          c.id === payload.categoryId ? { ...c, isActive: !c.isActive } : c
                      ),
                  }
                : prev
        );
    } else if (action === "DELETE_COMMENT_CATEGORY") {
        snapshotPatches.push({ scope: adminScope, key: "comments" });
        await mutateVaultSnapshot<any>(adminScope, "comments", (prev) =>
            prev
                ? {
                      ...prev,
                      categories: (prev.categories || []).filter(
                          (c: any) => c.id !== payload.categoryId
                      ),
                  }
                : prev
        );
    } else if (action === "DELETE_COMMENT_TEMPLATE") {
        snapshotPatches.push({ scope: adminScope, key: "comments" });
        await mutateVaultSnapshot<any>(adminScope, "comments", (prev) =>
            prev
                ? {
                      ...prev,
                      categories: (prev.categories || []).map((c: any) => ({
                          ...c,
                          templates: (c.templates || []).filter(
                              (t: any) => t.id !== payload.templateId
                          ),
                      })),
                  }
                : prev
        );
    }

    const syncActionName = action === "CREATE_ANNOUNCEMENT" ? "ANNOUNCEMENT_CREATE" : action;

    const queued = await uniportSyncEngine.enqueueAndMaybeSync({
        userId: session.user.id,
        role: session.user.role,
        campusId: campusId || session.activeCampusId || null,
        action: syncActionName,
        label: `Admin: ${action.replace(/_/g, " ").toLowerCase()}`,
        payload: { ...payload, campusId },
        token: session.token,
        clientTempId,
        dependsOnMutationId,
        attachmentBlobIds,
        snapshotPatches,
    });

    if (clientTempId) {
        adminTempMutationMap.set(clientTempId, queued.mutation.mutationId);
    }

    return { ...syntheticResult, mutationId: queued.mutation.mutationId };
}

