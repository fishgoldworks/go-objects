'use strict';

/**
 * Removes the last deep match in place and returns its previous value.
 *
 * Deletion uses configurability, not writability, and leaves array holes. Inspects the full forward
 * depth-first traversal before applying the final match. Replacement objects are not traversed.
 * Earlier writes and user side effects are not rolled back after errors. Traversal is pre-order
 * depth-first, visits own enumerable string/symbol properties and expands only arrays/plain records
 * below the root. See deep traversal rules.
 *
 * TypeScript requires explicitly dynamic input for deep mutation.
 *
 * @type {typeof import('../types/api.js').deepRemoveLast}
 * @param object The input root whose own enumerable properties are traversed.
 * @param valueOrPredicate A literal matched by SameValueZero, or a synchronous predicate using
 * truthiness. A function is always a predicate.
 * @param [options] Optional settings; see traversal options below. Unknown options throw. Defaults
 * to `undefined`.
 * @returns {ReturnType<typeof import('../types/api.js').deepRemoveLast>} The previous matching
 * value, or `undefined` when no property matches.
 * @throws {TypeError} when a required argument is omitted.
 * @throws {TypeError} for an invalid collection.
 * @throws {TypeError} for invalid options, depths or descent callbacks.
 * @throws {TypeError} when a matched property is non-configurable and cannot be deleted.
 * @throws Errors from getters, proxy traps or user callbacks propagate; earlier writes are not
 * rolled back.
 * @example
 * const input = { a: { n: 1 }, b: 2 };
 * Objects.deepRemoveLast(input, v => typeof v === 'number');   // => 2
 * input;                                                       // => { a: { n: 1 } }
 * @see https://github.com/fishgoldworks/go-objects/blob/master/docs/API.md#deepremovelastobject-valueorpredicate-options
 */
module.exports = require('./internal/deep').deepRemoveLast;
