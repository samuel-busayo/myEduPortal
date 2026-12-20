import test from "node:test";
import assert from "node:assert/strict";
import { buildRobotsConfig, serializeRobotsTxt } from "./robots-rules";

test("buildRobotsConfig permits Google-adstxt, Mediapartners-Google, and public legal pages on apex & www", () => {
    for (const host of ["schmgtportal.com", "www.schmgtportal.com"]) {
        const cfg = buildRobotsConfig(host);
        const rules = Array.isArray(cfg.rules) ? cfg.rules : [cfg.rules];
        const adsTxtRule = rules.find((r) => r.userAgent === "Google-adstxt");
        assert.ok(adsTxtRule);
        assert.deepEqual(adsTxtRule.allow, ["/ads.txt"]);

        const mediapartnersRule = rules.find((r) => r.userAgent === "Mediapartners-Google");
        assert.ok(mediapartnersRule);
        assert.ok(Array.isArray(mediapartnersRule.allow) && mediapartnersRule.allow.includes("/ads.txt"));

        const starRule = rules.find((r) => r.userAgent === "*");
        assert.ok(starRule);
        assert.ok(Array.isArray(starRule.allow) && starRule.allow.includes("/privacy"));
        assert.ok(Array.isArray(starRule.allow) && starRule.allow.includes("/dpa"));
        assert.ok(Array.isArray(starRule.disallow) && starRule.disallow.includes("/admin/"));
    }
});

test("buildRobotsConfig isolates control-room and tenant school subdomains from indexing", () => {
    for (const host of ["control-room.schmgtportal.com", "honeyland.schmgtportal.com"]) {
        const cfg = buildRobotsConfig(host);
        const rules = Array.isArray(cfg.rules) ? cfg.rules : [cfg.rules];
        assert.equal(rules.length, 1);
        assert.equal(rules[0]?.userAgent, "*");
        assert.equal(rules[0]?.disallow, "/");
    }
});

test("buildRobotsConfig exposes demo login & CBT PWA on demo subdomain only", () => {
    const cfg = buildRobotsConfig("demo.schmgtportal.com");
    const rules = Array.isArray(cfg.rules) ? cfg.rules : [cfg.rules];
    assert.ok(Array.isArray(rules[0]?.allow) && rules[0]?.allow.includes("/cbt-app"));
    assert.equal(cfg.sitemap, "https://demo.schmgtportal.com/sitemap-demo.xml");
});

test("serializeRobotsTxt emits valid Google-adstxt and host-scoped directives", () => {
    const apexText = serializeRobotsTxt(buildRobotsConfig("schmgtportal.com"));
    assert.match(apexText, /User-Agent: Google-adstxt\r?\nAllow: \/ads\.txt/);
    assert.match(apexText, /User-Agent: Mediapartners-Google\r?\nAllow: \/\r?\nAllow: \/uniport\r?\nAllow: \/ads\.txt/);
    assert.match(apexText, /Sitemap: https:\/\/schmgtportal\.com\/sitemap\.xml/);

    const controlText = serializeRobotsTxt(buildRobotsConfig("control-room.schmgtportal.com"));
    assert.equal(controlText, "User-Agent: *\nDisallow: /\n");
});

