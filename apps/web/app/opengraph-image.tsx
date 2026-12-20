import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "SchMgtPortal & SchMgt UniPort by GenAlpha EdTech Solution LTD";

export default function OpenGraphImage() {
    return new ImageResponse(
        (
            <div
                style={{
                    width: "100%",
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    padding: "64px",
                    background: "linear-gradient(135deg, #061C3D 0%, #092957 60%, #16477F 100%)",
                    color: "#FFFFFF",
                    fontFamily: "sans-serif",
                }}
            >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "14px",
                            background: "rgba(255, 255, 255, 0.1)",
                            border: "1px solid rgba(255, 255, 255, 0.2)",
                            borderRadius: "999px",
                            padding: "10px 22px",
                            fontSize: "20px",
                            fontWeight: 700,
                            color: "#F8C21A",
                        }}
                    >
                        <span>SchMgtPortal · SchMgt UniPort</span>
                    </div>
                    <div style={{ fontSize: "20px", color: "#CBD5E1", fontWeight: 600 }}>
                        GenAlpha EdTech Solution LTD
                    </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "980px" }}>
                    <div style={{ fontSize: "62px", fontWeight: 800, lineHeight: 1.08, letterSpacing: "-0.02em" }}>
                        Run Reports, School Fees, Lesson Notes &amp; CBT Exams in One Workspace.
                    </div>
                    <div style={{ fontSize: "26px", color: "#E2E8F0", lineHeight: 1.4 }}>
                        Cloud School Portal + Offline-Capable Windows &amp; Android Companion for Single and Multi-Campus Schools.
                    </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "18px", fontSize: "20px", fontWeight: 700 }}>
                    <div
                        style={{
                            background: "#F8C21A",
                            color: "#092957",
                            padding: "14px 28px",
                            borderRadius: "12px",
                        }}
                    >
                        1-Month Free Institutional Trial
                    </div>
                    <div
                        style={{
                            background: "rgba(255, 255, 255, 0.08)",
                            border: "1px solid rgba(255, 255, 255, 0.22)",
                            color: "#FFFFFF",
                            padding: "14px 28px",
                            borderRadius: "12px",
                        }}
                    >
                        schmgtportal.com · Web · Windows · Android
                    </div>
                </div>
            </div>
        ),
        { ...size }
    );
}

