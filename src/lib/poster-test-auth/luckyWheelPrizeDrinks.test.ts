import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { POSTER_TEST_BAR_ITEMS } from "../poster/posterTestBarCatalog";
import {
  isLuckyWheelBeerPrizeDrink,
  isLuckyWheelCocktailPrizeDrink,
  isLuckyWheelPrizeDrink,
} from "./luckyWheelPrizeDrinks";

describe("lucky wheel prize drinks", () => {
  it("gives Sapporo for a beer win and leaves Toucan out", () => {
    const beers = POSTER_TEST_BAR_ITEMS.filter((item) => item.barSubcategory === "beer");
    const prizeBeers = beers.filter(isLuckyWheelBeerPrizeDrink).map((item) => item.id);
    assert.deepEqual(prizeBeers, ["beer-light", "beer-dark"]);
    assert.equal(
      beers.filter((item) => item.id.startsWith("toucan-")).every((item) => !isLuckyWheelBeerPrizeDrink(item)),
      true,
    );
  });

  it("limits a cocktail win to drinks priced from 120000 to 140000", () => {
    const prizeCocktails = POSTER_TEST_BAR_ITEMS.filter(isLuckyWheelCocktailPrizeDrink);
    assert.deepEqual(
      prizeCocktails.map((item) => item.id),
      ["daiquiri", "gimlet", "white-russian", "whisky-cola", "gin-tonic", "mojito"],
    );
    assert.equal(
      POSTER_TEST_BAR_ITEMS.filter((item) => item.barSubcategory === "cocktail" && Number(item.price) > 140_000).every(
        (item) => !isLuckyWheelCocktailPrizeDrink(item),
      ),
      true,
    );
    assert.equal(isLuckyWheelPrizeDrink("cocktail", { id: "margarita", price: "150000", barSubcategory: "cocktail" }), false);
    assert.equal(isLuckyWheelPrizeDrink("beer", { id: "toucan-wheat", name: "Toucan Wheat", barSubcategory: "beer" }), false);
  });
});
