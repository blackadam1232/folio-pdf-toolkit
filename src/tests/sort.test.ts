import { describe, it, expect } from "vitest";
import {
  canMoveSelection,
  moveSelection,
  moveSelectionToBottom,
  moveSelectionToIndex,
  moveSelectionToTop,
  ordersEqual,
  reorderByInsertSlot,
  sortImageItems,
  swapById,
} from "../lib/sort";
import { ImageItem } from "../types";

const makeItem = (id: string, name: string, modified: number): ImageItem => ({
  id,
  file: new File([], name),
  name,
  size: 1024,
  modified,
  objectUrl: `blob:${id}`,
  width: 100,
  height: 100,
  rotation: 0,
});

describe("Image Sorting Engine", () => {
  const sampleItems: ImageItem[] = [
    makeItem("3", "scan10.png", 3000),
    makeItem("1", "scan1.png", 1000),
    makeItem("2", "scan2.png", 2000),
    makeItem("4", "scan20.png", 4000),
  ];

  it("Natural ascending sorts numerical suffixes naturally (1, 2, 10, 20)", () => {
    const sorted = sortImageItems(sampleItems, "natural-asc");
    expect(sorted.map((it) => it.name)).toEqual([
      "scan1.png",
      "scan2.png",
      "scan10.png",
      "scan20.png",
    ]);
  });

  it("Natural descending sorts numerical suffixes in reverse natural order (20, 10, 2, 1)", () => {
    const sorted = sortImageItems(sampleItems, "natural-desc");
    expect(sorted.map((it) => it.name)).toEqual([
      "scan20.png",
      "scan10.png",
      "scan2.png",
      "scan1.png",
    ]);
  });

  it("Filename A-Z sorts strictly alphabetically (scan1, scan10, scan2, scan20)", () => {
    const sorted = sortImageItems(sampleItems, "name-asc");
    expect(sorted.map((it) => it.name)).toEqual([
      "scan1.png",
      "scan10.png",
      "scan2.png",
      "scan20.png",
    ]);
  });

  it("Filename Z-A sorts strictly reverse alphabetically", () => {
    const sorted = sortImageItems(sampleItems, "name-desc");
    expect(sorted.map((it) => it.name)).toEqual([
      "scan20.png",
      "scan2.png",
      "scan10.png",
      "scan1.png",
    ]);
  });

  it("Date oldest sorts by modified timestamp ascending", () => {
    const sorted = sortImageItems(sampleItems, "date-oldest");
    expect(sorted.map((it) => it.modified)).toEqual([1000, 2000, 3000, 4000]);
  });

  it("Date newest sorts by modified timestamp descending", () => {
    const sorted = sortImageItems(sampleItems, "date-newest");
    expect(sorted.map((it) => it.modified)).toEqual([4000, 3000, 2000, 1000]);
  });

  it("Manual arrangement sorts by explicit order array of IDs", () => {
    const customOrder = ["4", "1", "3", "2"];
    const sorted = sortImageItems(sampleItems, "manual", customOrder);
    expect(sorted.map((it) => it.id)).toEqual(["4", "1", "3", "2"]);
  });
});

describe("Smooth Reorder, Move to Top, and Swap Helpers", () => {
  const ids = ["a", "b", "c", "d", "e"];

  it("canMoveSelection detects edge boundaries accurately", () => {
    expect(canMoveSelection(ids, new Set(["a", "b"]), -1)).toBe(false);
    expect(canMoveSelection(ids, new Set(["a", "b"]), 1)).toBe(true);
    expect(canMoveSelection(ids, new Set(["d", "e"]), 1)).toBe(false);
    expect(canMoveSelection(ids, new Set(["a", "c"]), -1)).toBe(true);
    expect(canMoveSelection(ids, new Set(), 1)).toBe(false);
  });

  it("moveSelection shifts selected group one step while preserving relative order", () => {
    expect(moveSelection(ids, new Set(["b", "d"]), -1)).toEqual(["b", "a", "d", "c", "e"]);
    expect(moveSelection(ids, new Set(["b", "d"]), 1)).toEqual(["a", "c", "b", "e", "d"]);
  });

  it("moveSelectionToTop moves selected pages to position #1 preserving order", () => {
    expect(moveSelectionToTop(ids, new Set(["c", "e"]))).toEqual(["c", "e", "a", "b", "d"]);
    expect(moveSelectionToTop(ids, new Set(["a"]))).toEqual(ids);
  });

  it("moveSelectionToBottom moves selected pages to the end preserving order", () => {
    expect(moveSelectionToBottom(ids, new Set(["a", "c"]))).toEqual(["b", "d", "e", "a", "c"]);
  });

  it("moveSelectionToIndex clamps target slot and preserves relative order", () => {
    expect(moveSelectionToIndex(ids, new Set(["d", "e"]), 1)).toEqual(["a", "d", "e", "b", "c"]);
    expect(moveSelectionToIndex(ids, new Set(["b"]), 99)).toEqual(["a", "c", "d", "e", "b"]);
    expect(moveSelectionToIndex(ids, new Set(["b"]), -5)).toEqual(["b", "a", "c", "d", "e"]);
  });

  it("swapById swaps two pages exactly and leaves invalid/identical swaps unchanged", () => {
    expect(swapById(ids, "b", "e")).toEqual(["a", "e", "c", "d", "b"]);
    expect(swapById(ids, "b", "b")).toEqual(ids);
    expect(swapById(ids, "b", "missing")).toEqual(ids);
  });

  it("reorderByInsertSlot inserts single or multi-card drag groups accurately", () => {
    expect(reorderByInsertSlot(ids, new Set(["d"]), 1)).toEqual(["a", "d", "b", "c", "e"]);
    expect(reorderByInsertSlot(ids, new Set(["b", "d"]), 5)).toEqual(["a", "c", "e", "b", "d"]);
    expect(reorderByInsertSlot(ids, new Set(["b", "d"]), 0)).toEqual(["b", "d", "a", "c", "e"]);
    expect(ordersEqual(reorderByInsertSlot(ids, new Set(["b"]), 1), ids)).toBe(true);
    expect(ordersEqual(reorderByInsertSlot(ids, new Set(["b"]), 2), ids)).toBe(true);
  });

  it("ordersEqual compares sequence equality element-by-element", () => {
    expect(ordersEqual(["a", "b"], ["a", "b"])).toBe(true);
    expect(ordersEqual(["a", "b"], ["b", "a"])).toBe(false);
    expect(ordersEqual(["a"], ["a", "b"])).toBe(false);
  });
});
