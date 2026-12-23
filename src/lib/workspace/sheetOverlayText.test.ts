import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  SHEET_TEXT_REF_WIDTH,
  defaultSheetOverlayTextFrame,
  mapRichHtmlFontSizes,
  sheetOverlayFontPx,
  sheetOverlayTextScale,
} from "@/lib/workspace/issueWorkspaceBoard";

describe("sheet overlay text scale", () => {
  it("keeps the stored size at the reference card width", () => {
    assert.equal(sheetOverlayTextScale(SHEET_TEXT_REF_WIDTH), 1);
    assert.equal(sheetOverlayFontPx(18, SHEET_TEXT_REF_WIDTH), 18);
  });

  it("grows text with a wide card and shrinks it on the canvas thumbnail", () => {
    assert.equal(sheetOverlayFontPx(18, 720), 36);
    assert.equal(sheetOverlayFontPx(18, 180), 9);
  });

  it("round-trips inline font sizes through the display scale", () => {
    const stored = `<span style="font-size: 24px">見出し</span>`;
    const shown = mapRichHtmlFontSizes(stored, 2);
    assert.equal(shown, `<span style="font-size: 48px">見出し</span>`);
    assert.equal(mapRichHtmlFontSizes(shown, 0.5), stored);
  });
});

describe("defaultSheetOverlayTextFrame", () => {
  it("opens a box tall enough for a few lines on a phone-sized card", () => {
    const frame = defaultSheetOverlayTextFrame(366, 250, { x: 50, y: 40 });
    assert.ok(frame.w >= 50);
    assert.ok(frame.h >= 28);
    assert.ok(frame.x >= 0);
    assert.ok(frame.y >= 0);
    assert.ok(frame.x + frame.w <= 100);
    assert.ok(frame.y + frame.h <= 100);
  });

  it("keeps the same proportions on a desktop-sized card", () => {
    const phone = defaultSheetOverlayTextFrame(366, 250, { x: 50, y: 50 });
    const desktop = defaultSheetOverlayTextFrame(1412, 963, { x: 50, y: 50 });
    assert.ok(Math.abs(phone.w - desktop.w) < 2);
    assert.ok(Math.abs(phone.h - desktop.h) < 4);
  });
});
