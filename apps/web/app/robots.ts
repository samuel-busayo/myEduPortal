import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_ROOT_DOMAIN 
    ? `https://${process.env.NEXT_PUBLIC_ROOT_DOMAIN}` 
    : "https://schmgtportal.com";

  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/register", "/login"],
      disallow: ["/admin/", "/teacher/", "/student/", "/control-room/"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
