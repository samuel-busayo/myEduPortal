import assert from "node:assert/strict";
import test from "node:test";
import { resolveAssessmentTargetArms } from "./cbt-category";

test("resolveAssessmentTargetArms defaults cleanly to All Arms when unrestricted", () => {
    const res = resolveAssessmentTargetArms({
        arms: [
            { id: "a1", name: "Emerald" },
            { id: "a2", name: "Ruby" },
        ],
        targetArmIds: [],
        singleArmName: null,
    });
    assert.deepEqual(res, {
        isAllArms: true,
        armNames: [],
        inlineText: "All Arms",
        countLabel: null,
    });
});

test("resolveAssessmentTargetArms collapses 3+ selected arms into a compact chip preview", () => {
    const res = resolveAssessmentTargetArms({
        arms: [
            { id: "a1", name: "Ruby" },
            { id: "a2", name: "Emerald" },
            { id: "a3", name: "Diamond" },
            { id: "a4", name: "Beryl" },
        ],
        targetArmIds: ["a1", "a2", "a3", "a4"],
    });
    assert.deepEqual(res, {
        isAllArms: false,
        armNames: ["Beryl", "Diamond", "Emerald", "Ruby"],
        inlineText: "Beryl, Diamond +2",
        countLabel: "4",
    });
});

test("resolveAssessmentTargetArms parses Director comma-separated targetArmsLabel cleanly", () => {
    const res = resolveAssessmentTargetArms({
        explicitTargetArmsLabel: "Emerald, Ruby, Gold",
    });
    assert.deepEqual(res, {
        isAllArms: false,
        armNames: ["Emerald", "Gold", "Ruby"],
        inlineText: "Emerald, Gold +1",
        countLabel: "3",
    });
});

