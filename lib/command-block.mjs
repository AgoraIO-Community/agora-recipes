// Rules for the recipe hero's run block: which views exist, which is first, and which hints show.

/**
 * @param {boolean} hasCli the recipe declares `cli`
 * @param {boolean} hasPrompt the recipe has a guide prompt
 * @returns {("cli" | "prompt")[]} available views; the first is the default
 */
export function commandBlockViews(hasCli, hasPrompt) {
  return [...(hasCli ? ["cli"] : []), ...(hasPrompt ? ["prompt"] : [])]
}

/**
 * Hints under the field: the install hint needs `cli`.
 * @param {boolean} hasCli
 * @returns {"install"[]}
 */
export function commandBlockHints(hasCli) {
  return hasCli ? ["install"] : []
}

/**
 * Regions the field's region switch offers. Only zh-Hans shows the switch;
 * every other locale has no choice and stays on Agora (Global).
 * @param {string} locale
 * @returns {("cn" | "global")[]}
 */
export function commandBlockRegions(locale) {
  return locale === "zh-Hans" ? ["cn", "global"] : []
}

/**
 * The region the block starts in. zh-Hans starts on Agora (China) and may switch;
 * every other locale is always Agora (Global).
 * @param {string} locale
 * @returns {"cn" | "global"}
 */
export function commandBlockRegion(locale) {
  return locale === "zh-Hans" ? "cn" : "global"
}

/**
 * The CLI view text and copy payload. Agora (China) logs in to its control plane
 * first; the CLI then keeps that region for `agora init`.
 * @param {string} command the `agora init …` line
 * @param {"cn" | "global"} region
 */
export function commandBlockCli(command, region) {
  return region === "cn" ? `agora login --region cn\n${command}` : command
}
