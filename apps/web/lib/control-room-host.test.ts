import test from "node:test";
import assert from "node:assert/strict";
import {
    buildControlRoomOrigin,
    extractHostSubdomain,
    isControlRoomHost,
    isRootHost,
} from "./control-room-host";

test("isControlRoomHost isolates control-room subdomain strictly across allowed base domains", () => {
    assert.equal(isControlRoomHost("control-room.schmgtportal.com"), true);
    assert.equal(isControlRoomHost("control-room.schmgtportal.com:443"), true);
    assert.equal(isControlRoomHost("control-room.localhost:3000"), true);
    assert.equal(isControlRoomHost("control-room.schmgtportal.vercel.app"), true);

    assert.equal(isControlRoomHost("schmgtportal.com"), false);
    assert.equal(isControlRoomHost("www.schmgtportal.com"), false);
    assert.equal(isControlRoomHost("demo.schmgtportal.com"), false);
    assert.equal(isControlRoomHost("evil-control-room.schmgtportal.com"), false);
    assert.equal(isControlRoomHost("control-room.evil.com"), false);
    assert.equal(isControlRoomHost("localhost:3000"), false);
});

test("isRootHost and extractHostSubdomain classify apex vs school tenants", () => {
    assert.equal(isRootHost("schmgtportal.com"), true);
    assert.equal(isRootHost("www.schmgtportal.com"), true);
    assert.equal(isRootHost("demo.schmgtportal.com"), false);
    assert.equal(extractHostSubdomain("demo.schmgtportal.com"), "demo");
    assert.equal(extractHostSubdomain("control-room.schmgtportal.com"), "control-room");
});

test("buildControlRoomOrigin builds protocol-accurate dedicated Control Room origins", () => {
    assert.equal(
        buildControlRoomOrigin("schmgtportal.com"),
        "https://control-room.schmgtportal.com"
    );
    assert.equal(
        buildControlRoomOrigin("demo.schmgtportal.com"),
        "https://control-room.schmgtportal.com"
    );
    assert.equal(
        buildControlRoomOrigin("localhost:3000"),
        "http://control-room.localhost:3000"
    );
});

