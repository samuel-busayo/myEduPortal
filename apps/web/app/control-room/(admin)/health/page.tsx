import React from "react";
import { CBT_RELEASE } from "@/lib/cbt-releases";
import { runControlRoomDiagnostics } from "@/lib/control-room-diagnostics";
import { UNIPORT_RELEASE } from "@/lib/uniport-releases";
import { HealthClient } from "./health-client";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "System Checkups & Infrastructure Health | Control Room",
};

export default async function ControlRoomHealthPage() {
    const report = await runControlRoomDiagnostics();
    return (
        <HealthClient
            initialReport={report}
            releaseTargets={{
                uniportVersion: UNIPORT_RELEASE.version,
                cbtVersion: CBT_RELEASE.version,
            }}
        />
    );
}

