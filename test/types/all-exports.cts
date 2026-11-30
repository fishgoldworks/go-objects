import O = require('go-objects');
type IsAny<T> = 0 extends 1 & T ? true : false;
type Expect<T extends false> = T;
import clone = require('go-objects/clone');
import legacy_clone = require('go-objects/src/clone.js');
const same_clone: typeof O.clone = clone;
const legacySame_clone: typeof clone = legacy_clone;

type Checked_clone = Expect<IsAny<typeof clone>>;
import count = require('go-objects/count');
import legacy_count = require('go-objects/src/count.js');
const same_count: typeof O.count = count;
const legacySame_count: typeof count = legacy_count;

type Checked_count = Expect<IsAny<typeof count>>;
import deepClone = require('go-objects/deepClone');
import legacy_deepClone = require('go-objects/src/deepClone.js');
const same_deepClone: typeof O.deepClone = deepClone;
const legacySame_deepClone: typeof deepClone = legacy_deepClone;

type Checked_deepClone = Expect<IsAny<typeof deepClone>>;
import deepCount = require('go-objects/deepCount');
import legacy_deepCount = require('go-objects/src/deepCount.js');
const same_deepCount: typeof O.deepCount = deepCount;
const legacySame_deepCount: typeof deepCount = legacy_deepCount;

type Checked_deepCount = Expect<IsAny<typeof deepCount>>;
import deepFilter = require('go-objects/deepFilter');
import legacy_deepFilter = require('go-objects/src/deepFilter.js');
const same_deepFilter: typeof O.deepFilter = deepFilter;
const legacySame_deepFilter: typeof deepFilter = legacy_deepFilter;

type Checked_deepFilter = Expect<IsAny<typeof deepFilter>>;
import deepFind = require('go-objects/deepFind');
import legacy_deepFind = require('go-objects/src/deepFind.js');
const same_deepFind: typeof O.deepFind = deepFind;
const legacySame_deepFind: typeof deepFind = legacy_deepFind;

type Checked_deepFind = Expect<IsAny<typeof deepFind>>;
import deepFindAll = require('go-objects/deepFindAll');
import legacy_deepFindAll = require('go-objects/src/deepFindAll.js');
const same_deepFindAll: typeof O.deepFindAll = deepFindAll;
const legacySame_deepFindAll: typeof deepFindAll = legacy_deepFindAll;

type Checked_deepFindAll = Expect<IsAny<typeof deepFindAll>>;
import deepFindKey = require('go-objects/deepFindKey');
import legacy_deepFindKey = require('go-objects/src/deepFindKey.js');
const same_deepFindKey: typeof O.deepFindKey = deepFindKey;
const legacySame_deepFindKey: typeof deepFindKey = legacy_deepFindKey;

type Checked_deepFindKey = Expect<IsAny<typeof deepFindKey>>;
import deepFindLast = require('go-objects/deepFindLast');
import legacy_deepFindLast = require('go-objects/src/deepFindLast.js');
const same_deepFindLast: typeof O.deepFindLast = deepFindLast;
const legacySame_deepFindLast: typeof deepFindLast = legacy_deepFindLast;

type Checked_deepFindLast = Expect<IsAny<typeof deepFindLast>>;
import deepForEach = require('go-objects/deepForEach');
import legacy_deepForEach = require('go-objects/src/deepForEach.js');
const same_deepForEach: typeof O.deepForEach = deepForEach;
const legacySame_deepForEach: typeof deepForEach = legacy_deepForEach;

type Checked_deepForEach = Expect<IsAny<typeof deepForEach>>;
import deepMap = require('go-objects/deepMap');
import legacy_deepMap = require('go-objects/src/deepMap.js');
const same_deepMap: typeof O.deepMap = deepMap;
const legacySame_deepMap: typeof deepMap = legacy_deepMap;

type Checked_deepMap = Expect<IsAny<typeof deepMap>>;
import deepMapKeys = require('go-objects/deepMapKeys');
import legacy_deepMapKeys = require('go-objects/src/deepMapKeys.js');
const same_deepMapKeys: typeof O.deepMapKeys = deepMapKeys;
const legacySame_deepMapKeys: typeof deepMapKeys = legacy_deepMapKeys;

type Checked_deepMapKeys = Expect<IsAny<typeof deepMapKeys>>;
import deepRemove = require('go-objects/deepRemove');
import legacy_deepRemove = require('go-objects/src/deepRemove.js');
const same_deepRemove: typeof O.deepRemove = deepRemove;
const legacySame_deepRemove: typeof deepRemove = legacy_deepRemove;

type Checked_deepRemove = Expect<IsAny<typeof deepRemove>>;
import deepRemoveAll = require('go-objects/deepRemoveAll');
import legacy_deepRemoveAll = require('go-objects/src/deepRemoveAll.js');
const same_deepRemoveAll: typeof O.deepRemoveAll = deepRemoveAll;
const legacySame_deepRemoveAll: typeof deepRemoveAll = legacy_deepRemoveAll;

type Checked_deepRemoveAll = Expect<IsAny<typeof deepRemoveAll>>;
import deepRemoveLast = require('go-objects/deepRemoveLast');
import legacy_deepRemoveLast = require('go-objects/src/deepRemoveLast.js');
const same_deepRemoveLast: typeof O.deepRemoveLast = deepRemoveLast;
const legacySame_deepRemoveLast: typeof deepRemoveLast = legacy_deepRemoveLast;

type Checked_deepRemoveLast = Expect<IsAny<typeof deepRemoveLast>>;
import deepReplace = require('go-objects/deepReplace');
import legacy_deepReplace = require('go-objects/src/deepReplace.js');
const same_deepReplace: typeof O.deepReplace = deepReplace;
const legacySame_deepReplace: typeof deepReplace = legacy_deepReplace;

type Checked_deepReplace = Expect<IsAny<typeof deepReplace>>;
import deepReplaceAll = require('go-objects/deepReplaceAll');
import legacy_deepReplaceAll = require('go-objects/src/deepReplaceAll.js');
const same_deepReplaceAll: typeof O.deepReplaceAll = deepReplaceAll;
const legacySame_deepReplaceAll: typeof deepReplaceAll = legacy_deepReplaceAll;

type Checked_deepReplaceAll = Expect<IsAny<typeof deepReplaceAll>>;
import deepReplaceLast = require('go-objects/deepReplaceLast');
import legacy_deepReplaceLast = require('go-objects/src/deepReplaceLast.js');
const same_deepReplaceLast: typeof O.deepReplaceLast = deepReplaceLast;
const legacySame_deepReplaceLast: typeof deepReplaceLast = legacy_deepReplaceLast;

type Checked_deepReplaceLast = Expect<IsAny<typeof deepReplaceLast>>;
import entries = require('go-objects/entries');
import legacy_entries = require('go-objects/src/entries.js');
const same_entries: typeof O.entries = entries;
const legacySame_entries: typeof entries = legacy_entries;

type Checked_entries = Expect<IsAny<typeof entries>>;
import every = require('go-objects/every');
import legacy_every = require('go-objects/src/every.js');
const same_every: typeof O.every = every;
const legacySame_every: typeof every = legacy_every;

type Checked_every = Expect<IsAny<typeof every>>;
import except = require('go-objects/except');
import legacy_except = require('go-objects/src/except.js');
const same_except: typeof O.except = except;
const legacySame_except: typeof except = legacy_except;

type Checked_except = Expect<IsAny<typeof except>>;
import filter = require('go-objects/filter');
import legacy_filter = require('go-objects/src/filter.js');
const same_filter: typeof O.filter = filter;
const legacySame_filter: typeof filter = legacy_filter;

type Checked_filter = Expect<IsAny<typeof filter>>;
import find = require('go-objects/find');
import legacy_find = require('go-objects/src/find.js');
const same_find: typeof O.find = find;
const legacySame_find: typeof find = legacy_find;

type Checked_find = Expect<IsAny<typeof find>>;
import findAll = require('go-objects/findAll');
import legacy_findAll = require('go-objects/src/findAll.js');
const same_findAll: typeof O.findAll = findAll;
const legacySame_findAll: typeof findAll = legacy_findAll;

type Checked_findAll = Expect<IsAny<typeof findAll>>;
import findEntry = require('go-objects/findEntry');
import legacy_findEntry = require('go-objects/src/findEntry.js');
const same_findEntry: typeof O.findEntry = findEntry;
const legacySame_findEntry: typeof findEntry = legacy_findEntry;

type Checked_findEntry = Expect<IsAny<typeof findEntry>>;
import findKey = require('go-objects/findKey');
import legacy_findKey = require('go-objects/src/findKey.js');
const same_findKey: typeof O.findKey = findKey;
const legacySame_findKey: typeof findKey = legacy_findKey;

type Checked_findKey = Expect<IsAny<typeof findKey>>;
import findLast = require('go-objects/findLast');
import legacy_findLast = require('go-objects/src/findLast.js');
const same_findLast: typeof O.findLast = findLast;
const legacySame_findLast: typeof findLast = legacy_findLast;

type Checked_findLast = Expect<IsAny<typeof findLast>>;
import findPath = require('go-objects/findPath');
import legacy_findPath = require('go-objects/src/findPath.js');
const same_findPath: typeof O.findPath = findPath;
const legacySame_findPath: typeof findPath = legacy_findPath;

type Checked_findPath = Expect<IsAny<typeof findPath>>;
import forEach = require('go-objects/forEach');
import legacy_forEach = require('go-objects/src/forEach.js');
const same_forEach: typeof O.forEach = forEach;
const legacySame_forEach: typeof forEach = legacy_forEach;

type Checked_forEach = Expect<IsAny<typeof forEach>>;
import get = require('go-objects/get');
import legacy_get = require('go-objects/src/get.js');
const same_get: typeof O.get = get;
const legacySame_get: typeof get = legacy_get;

type Checked_get = Expect<IsAny<typeof get>>;
import getEach = require('go-objects/getEach');
import legacy_getEach = require('go-objects/src/getEach.js');
const same_getEach: typeof O.getEach = getEach;
const legacySame_getEach: typeof getEach = legacy_getEach;

type Checked_getEach = Expect<IsAny<typeof getEach>>;
import has = require('go-objects/has');
import legacy_has = require('go-objects/src/has.js');
const same_has: typeof O.has = has;
const legacySame_has: typeof has = legacy_has;

type Checked_has = Expect<IsAny<typeof has>>;
import hasKey = require('go-objects/hasKey');
import legacy_hasKey = require('go-objects/src/hasKey.js');
const same_hasKey: typeof O.hasKey = hasKey;
const legacySame_hasKey: typeof hasKey = legacy_hasKey;

type Checked_hasKey = Expect<IsAny<typeof hasKey>>;
import hasProp = require('go-objects/hasProp');
import legacy_hasProp = require('go-objects/src/hasProp.js');
const same_hasProp: typeof O.hasProp = hasProp;
const legacySame_hasProp: typeof hasProp = legacy_hasProp;

type Checked_hasProp = Expect<IsAny<typeof hasProp>>;
import hasValue = require('go-objects/hasValue');
import legacy_hasValue = require('go-objects/src/hasValue.js');
const same_hasValue: typeof O.hasValue = hasValue;
const legacySame_hasValue: typeof hasValue = legacy_hasValue;

type Checked_hasValue = Expect<IsAny<typeof hasValue>>;
import intersect = require('go-objects/intersect');
import legacy_intersect = require('go-objects/src/intersect.js');
const same_intersect: typeof O.intersect = intersect;
const legacySame_intersect: typeof intersect = legacy_intersect;

type Checked_intersect = Expect<IsAny<typeof intersect>>;
import keys = require('go-objects/keys');
import legacy_keys = require('go-objects/src/keys.js');
const same_keys: typeof O.keys = keys;
const legacySame_keys: typeof keys = legacy_keys;

type Checked_keys = Expect<IsAny<typeof keys>>;
import map = require('go-objects/map');
import legacy_map = require('go-objects/src/map.js');
const same_map: typeof O.map = map;
const legacySame_map: typeof map = legacy_map;

type Checked_map = Expect<IsAny<typeof map>>;
import mapKeys = require('go-objects/mapKeys');
import legacy_mapKeys = require('go-objects/src/mapKeys.js');
const same_mapKeys: typeof O.mapKeys = mapKeys;
const legacySame_mapKeys: typeof mapKeys = legacy_mapKeys;

type Checked_mapKeys = Expect<IsAny<typeof mapKeys>>;
import merge = require('go-objects/merge');
import legacy_merge = require('go-objects/src/merge.js');
const same_merge: typeof O.merge = merge;
const legacySame_merge: typeof merge = legacy_merge;

type Checked_merge = Expect<IsAny<typeof merge>>;
import omit = require('go-objects/omit');
import legacy_omit = require('go-objects/src/omit.js');
const same_omit: typeof O.omit = omit;
const legacySame_omit: typeof omit = legacy_omit;

type Checked_omit = Expect<IsAny<typeof omit>>;
import pick = require('go-objects/pick');
import legacy_pick = require('go-objects/src/pick.js');
const same_pick: typeof O.pick = pick;
const legacySame_pick: typeof pick = legacy_pick;

type Checked_pick = Expect<IsAny<typeof pick>>;
import reduce = require('go-objects/reduce');
import legacy_reduce = require('go-objects/src/reduce.js');
const same_reduce: typeof O.reduce = reduce;
const legacySame_reduce: typeof reduce = legacy_reduce;

type Checked_reduce = Expect<IsAny<typeof reduce>>;
import reduceRight = require('go-objects/reduceRight');
import legacy_reduceRight = require('go-objects/src/reduceRight.js');
const same_reduceRight: typeof O.reduceRight = reduceRight;
const legacySame_reduceRight: typeof reduceRight = legacy_reduceRight;

type Checked_reduceRight = Expect<IsAny<typeof reduceRight>>;
import remove = require('go-objects/remove');
import legacy_remove = require('go-objects/src/remove.js');
const same_remove: typeof O.remove = remove;
const legacySame_remove: typeof remove = legacy_remove;

type Checked_remove = Expect<IsAny<typeof remove>>;
import removeAll = require('go-objects/removeAll');
import legacy_removeAll = require('go-objects/src/removeAll.js');
const same_removeAll: typeof O.removeAll = removeAll;
const legacySame_removeAll: typeof removeAll = legacy_removeAll;

type Checked_removeAll = Expect<IsAny<typeof removeAll>>;
import removeLast = require('go-objects/removeLast');
import legacy_removeLast = require('go-objects/src/removeLast.js');
const same_removeLast: typeof O.removeLast = removeLast;
const legacySame_removeLast: typeof removeLast = legacy_removeLast;

type Checked_removeLast = Expect<IsAny<typeof removeLast>>;
import replace = require('go-objects/replace');
import legacy_replace = require('go-objects/src/replace.js');
const same_replace: typeof O.replace = replace;
const legacySame_replace: typeof replace = legacy_replace;

type Checked_replace = Expect<IsAny<typeof replace>>;
import replaceAll = require('go-objects/replaceAll');
import legacy_replaceAll = require('go-objects/src/replaceAll.js');
const same_replaceAll: typeof O.replaceAll = replaceAll;
const legacySame_replaceAll: typeof replaceAll = legacy_replaceAll;

type Checked_replaceAll = Expect<IsAny<typeof replaceAll>>;
import replaceLast = require('go-objects/replaceLast');
import legacy_replaceLast = require('go-objects/src/replaceLast.js');
const same_replaceLast: typeof O.replaceLast = replaceLast;
const legacySame_replaceLast: typeof replaceLast = legacy_replaceLast;

type Checked_replaceLast = Expect<IsAny<typeof replaceLast>>;
import set = require('go-objects/set');
import legacy_set = require('go-objects/src/set.js');
const same_set: typeof O.set = set;
const legacySame_set: typeof set = legacy_set;

type Checked_set = Expect<IsAny<typeof set>>;
import setEach = require('go-objects/setEach');
import legacy_setEach = require('go-objects/src/setEach.js');
const same_setEach: typeof O.setEach = setEach;
const legacySame_setEach: typeof setEach = legacy_setEach;

type Checked_setEach = Expect<IsAny<typeof setEach>>;
import some = require('go-objects/some');
import legacy_some = require('go-objects/src/some.js');
const same_some: typeof O.some = some;
const legacySame_some: typeof some = legacy_some;

type Checked_some = Expect<IsAny<typeof some>>;
import unset = require('go-objects/unset');
import legacy_unset = require('go-objects/src/unset.js');
const same_unset: typeof O.unset = unset;
const legacySame_unset: typeof unset = legacy_unset;

type Checked_unset = Expect<IsAny<typeof unset>>;
import update = require('go-objects/update');
import legacy_update = require('go-objects/src/update.js');
const same_update: typeof O.update = update;
const legacySame_update: typeof update = legacy_update;

type Checked_update = Expect<IsAny<typeof update>>;
import values = require('go-objects/values');
import legacy_values = require('go-objects/src/values.js');
const same_values: typeof O.values = values;
const legacySame_values: typeof values = legacy_values;

type Checked_values = Expect<IsAny<typeof values>>;

const numbers = { a: 1, b: 2 };

O.forEach(numbers, function (value, key, obj) {
  // eslint-disable-next-line @typescript-eslint/no-this-alias -- This binding checks the callback receiver type.
  const current: typeof numbers = this;
});
O.hasKey(numbers, 'a');
O.hasProp(numbers, 'b');
O.hasValue(numbers, 2);
const found: number | undefined = O.find(numbers, (n) => n > 1);
const last: number | undefined = O.findLast(numbers, 2);
const foundAll: number[] = O.findAll(numbers, (n) => n > 1);
const key: 'a' | 'b' | undefined = O.findKey(numbers, 1);

O(numbers)
  .forEach((n) => n)
  .filter((n) => n > 0)
  .count();
O(numbers).keys().unwrap();
O(numbers).values().unwrap();
O(numbers).entries().unwrap();
O(numbers).hasKey('a');
O(numbers).hasProp('a');
O(numbers).hasValue(1);
O(numbers).find(1);
O(numbers).findLast(1);
O(numbers).findAll(1);
O(numbers).findKey(1);
O(numbers).findEntry(1);
O(numbers).some(1);
O(numbers).every(1);
O(numbers).count(1);
O(numbers).count();
O(numbers).mapKeys((v, k) => k, { onCollision: 'throw' });
O(numbers).reduce((n, v) => n + v, 0);
O(numbers).reduceRight((n, v) => n + v);
O(numbers).omit(['a']).merge({ c: 3 }).intersect({ c: 3 }).except({ c: 2 });
O(numbers).set('a', 3).setEach(['a', 'b'], 4);
const deletable: Partial<typeof numbers> = { ...numbers };
const dynamicMutation: Record<string, unknown> = { ...numbers };

O(deletable).unset('a');
O(numbers).getEach(['a', 'b'], 0);
O(numbers).get('a', 0);
O(deletable)
  .remove(1)
  .replace(2, (n) => (n ?? 0) + 1)
  .removeLast(3)
  .replaceLast(4, 5)
  .removeAll(4)
  .replaceAll(5, 6);
O.remove(deletable, 1);
O.removeLast(deletable, 2);
O.removeAll(deletable, 2);
O.replace(numbers, 1, (n) => n + 1);
O.replaceLast(numbers, 2, 3);
O.replaceAll(numbers, 2, 3);
O.deepForEach(numbers, (v, k, p, path) => {});
O.deepMap(numbers, (v) => v);
O.deepFilter(numbers, (v) => v !== undefined);
O(numbers)
  .deepForEach((v, k, p, path) => {})
  .deepClone()
  .clone();
O(numbers).deepMap((v) => v);
O(numbers).deepFilter((v) => true);
O(numbers).deepMapKeys((v, k) => k);
O(numbers).deepFind((v) => v === 1);
O(numbers).deepFindLast((v) => v === 1);
O(numbers).deepFindAll(1);
O(numbers).deepFindKey(1);
O(numbers).findPath(1);
O(numbers).deepCount(1);
O(dynamicMutation)
  .deepRemove(1)
  .deepRemoveLast(1)
  .deepRemoveAll(1)
  .deepReplace(1, (v) => 2)
  .deepReplaceLast(2, 3)
  .deepReplaceAll(3, 4);
O.deepFindLast(numbers, 1);
O.deepFindAll(numbers, 1);
O.deepFindKey(numbers, 1);
O.findPath(numbers, 1);
O.deepCount(numbers, 1);
O.deepRemove(dynamicMutation, 1);
O.deepRemoveLast(dynamicMutation, 1);
O.deepRemoveAll(dynamicMutation, 1);
O.deepReplace(dynamicMutation, 1, 2);
O.deepReplaceLast(dynamicMutation, 1, 2);
O.deepReplaceAll(dynamicMutation, 1, 2);

import v3_setImmutable = require('go-objects/setImmutable');
const match_v3_setImmutable: typeof O.setImmutable = v3_setImmutable;

import v3_updateImmutable = require('go-objects/updateImmutable');
const match_v3_updateImmutable: typeof O.updateImmutable = v3_updateImmutable;

import v3_unsetImmutable = require('go-objects/unsetImmutable');
const match_v3_unsetImmutable: typeof O.unsetImmutable = v3_unsetImmutable;

import v3_deepFindEntry = require('go-objects/deepFindEntry');
const match_v3_deepFindEntry: typeof O.deepFindEntry = v3_deepFindEntry;
