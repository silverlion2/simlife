"use strict";

// In an empty PC profile, take the default fittings through the same Enter
// button a player uses. Never alter a saved character or dismiss recovery.
module.exports = async function arrive(page) {
  if (!(await page.locator("#entryHaven").isVisible())) return;
  await page.locator("#entryDepart").click();
  await page.waitForSelector("#entryHaven", { state:"hidden" });
  await page.waitForSelector("#transition", { state:"hidden", timeout:300000 });
};
