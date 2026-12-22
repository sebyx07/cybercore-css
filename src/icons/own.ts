// A module of its own: importing it from the registry would bring every icon along.

/** Not `in`, which also finds the `constructor` every object inherits. (`Object.hasOwn` is ES2022.) */
export const hasOwn = (object: object, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(object, key);
