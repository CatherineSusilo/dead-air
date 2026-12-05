// Which files under public/ were present when the game was built.
const list = typeof __PUBLIC_FILES__ === 'undefined' ? [] : __PUBLIC_FILES__;
const set = new Set(list);

export const hasAsset = (path) => set.has(path);
export const assetsIn = (prefix) => list.filter((p) => p.startsWith(prefix));
