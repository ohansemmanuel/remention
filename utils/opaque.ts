/**
 * @see https://codemix.com/opaque-types-in-javascript
 */
export type OpaqueType<Type, Description> = Type & [Description];
