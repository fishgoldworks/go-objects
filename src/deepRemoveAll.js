'use strict';

/**
 * Removes all selected deep matches in place and returns their previous values.
 *
 * Deletion uses configurability, not writability, and leaves array holes. Matched branches are
 * pruned: detached descendants are not subsequently changed. Replacement objects are not traversed.
 * Earlier writes and user side effects are not rolled back after errors. Traversal is pre-order
 * depth-first, visits own enumerable string/symbol properties and expands only arrays/plain records
 * below the root. See deep traversal rules.
 *
 * TypeScript requires explicitly dynamic input for deep mutation.
 *
 * @type {typeof import('../types/api.js').deepRemoveAll}
 * @param object The input root whose own enumerable properties are traversed.
 * @param valueOrPredicate A literal matched by SameValueZero, or a synchronous predicate using
 * truthiness. A function is always a predicate.
 * @param [options] Optional settings; see traversal options below. Unknown options throw. Defaults
 * to `undefined`.
 * @returns {ReturnType<typeof import('../types/api.js').deepRemoveAll>} A new array of previous
 * values in traversal order, or `[]` when nothing matches.
 * @throws {TypeError} when a required argument is omitted.
 * @throws {TypeError} for an invalid collection.
 * @throws {TypeError} for invalid options, depths or descent callbacks.
 * @throws {TypeError} when a matched property is non-configurable and cannot be deleted.
 * @throws Errors from getters, proxy traps or user callbacks propagate; earlier writes are not
 * rolled back.
 * @example
 * const input = { a: { n: 1 }, b: 2 };
 * Objects.deepRemoveAll(input, v => typeof v === 'number');  // => [1, 2]
 * input;                                                     // => { a: {} }
 * @see https://github.com/fishgoldworks/go-objects/blob/master/docs/API.md#deepremoveallobject-valueorpredicate-options
 */
module.exports = require('./internal/deep').deepRemoveAll;
