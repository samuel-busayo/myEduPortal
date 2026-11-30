import { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SchMgtPortal",
    short_name: "SchMgtPortal",
    description: "Unified cloud school portal and SchMgt UniPort Windows/Android suite for Directors, Administrators, Teachers, Parents, and Students by GenAlpha EdTech Solution LTD.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0f172a",
    icons: [
      {
        src: "/schmgt_logo.png",
        sizes: "any",
        type: "image/png",
      },
    ],
  };
}
