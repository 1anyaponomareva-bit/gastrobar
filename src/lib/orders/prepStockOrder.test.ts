import assert from "node:assert/strict";
import { test } from "node:test";
import { applyPrepStockOrder, mergePrepStockOrder, movePrepStockEntry } from "./prepStockOrder";

const item = (id: string, sortOrder = 0) => ({ id, sortOrder, name: { en: id.toUpperCase() } });

test("saved order wins and newly flagged items go to the end", () => {
  const result = applyPrepStockOrder(
    [item("new", 0), item("a", 999), item("b"), item("another")],
    new Map([
      ["a", 20],
      ["b", 10],
    ]),
  );
  assert.deepEqual(
    result.map((entry) => entry.id),
    ["b", "a", "another", "new"],
  );
  assert.deepEqual(
    result.map((entry) => entry.sortOrder),
    [10, 20, 30, 40],
  );
});

test("reorder ignores unknown ids and keeps missing ones at the end", () => {
  assert.deepEqual(mergePrepStockOrder(["a", "b", "c", "d"], ["c", "x", "a", "c"]), ["c", "a", "b", "d"]);
});

test("moving a row shifts the rows between", () => {
  assert.deepEqual(movePrepStockEntry(["a", "b", "c"], 2, 0), ["c", "a", "b"]);
  assert.deepEqual(movePrepStockEntry(["a", "b", "c"], 0, -1), ["a", "b", "c"]);
});
