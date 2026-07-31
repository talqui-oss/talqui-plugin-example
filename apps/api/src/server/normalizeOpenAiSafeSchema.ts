import { z } from 'zod';

/**
 * OpenAI's strict function-calling / structured-outputs mode requires every
 * property of a tool's JSON Schema to be listed in `required`. `z.optional()`
 * and `z.default()` both drop the field from `required` when converted to
 * JSON Schema, silently breaking that contract. This normalizer unwraps those
 * fields back to their required inner type and documents the original intent
 * in the field's description, so tool authors can keep writing idiomatic zod.
 *
 * `z.record()` has a separate incompatibility: zod always emits a
 * `propertyNames` keyword for it, which OpenAI's strict schema subset rejects
 * outright (`'propertyNames' is not permitted`). We rewrite it to
 * `z.object({}).catchall(valueType)` to at least clear that specific
 * rejection — but this is only a PARTIAL mitigation, not a real fix: OpenAI's
 * strict mode also requires `additionalProperties: false` on every object,
 * and `.catchall()` can never produce that (its whole point is a non-false
 * additionalProperties schema). A genuinely dynamic-key object is not
 * representable in strict mode at all, full stop — the correct fix is a
 * `z.string()` field carrying a JSON-encoded object, parsed in the handler.
 * ESLint hard-blocks `z.record()` for exactly this reason; do not treat this
 * rewrite as sufficient on its own.
 *
 * Only top-level shape fields are normalized — no current tool nests schemas,
 * so recursing into nested objects/arrays/unions is out of scope for now.
 */

const OPTIONAL_SUFFIX = '(Optional Field, send "" for empty)';

function buildDefaultSuffix(value: unknown): string {
  return `(Default value: ${JSON.stringify(value)})`;
}

function appendSuffix(description: string | undefined, suffix: string): string {
  if (description?.includes(suffix)) {
    return description;
  }
  return description ? `${description} ${suffix}` : suffix;
}

function resolveDefaultValue(field: z.ZodDefault<z.ZodTypeAny> | z.ZodPrefault<z.ZodTypeAny>): unknown {
  const defaultValue = field.def.defaultValue;
  return typeof defaultValue === 'function' ? (defaultValue as () => unknown)() : defaultValue;
}

/*
 * `instanceof z.ZodOptional` narrows to `ZodOptional<core.$ZodType>` (the class's
 * default generic), not `ZodOptional<ZodTypeAny>` — losing `.describe()`/`.unwrap()`
 * on the narrowed type even though `field` itself is classic ZodTypeAny. Explicit
 * type predicates sidestep that by declaring the narrowed type ourselves.
 */
function isOptionalField(field: z.ZodTypeAny): field is z.ZodOptional<z.ZodTypeAny> | z.ZodExactOptional<z.ZodTypeAny> {
  return field instanceof z.ZodOptional || field instanceof z.ZodExactOptional;
}

function isDefaultField(field: z.ZodTypeAny): field is z.ZodDefault<z.ZodTypeAny> | z.ZodPrefault<z.ZodTypeAny> {
  return field instanceof z.ZodDefault || field instanceof z.ZodPrefault;
}

function isRecordField(field: z.ZodTypeAny): field is z.ZodRecord {
  return field instanceof z.ZodRecord;
}

function normalizeRecordField(field: z.ZodRecord): z.ZodTypeAny {
  const catchallSchema = z.object({}).catchall(field.valueType);
  return field.description ? catchallSchema.describe(field.description) : catchallSchema;
}

function normalizeField(field: z.ZodTypeAny): z.ZodTypeAny {
  if (isOptionalField(field)) {
    const inner = normalizeField(field.unwrap());
    const description = field.description ?? inner.description;
    return inner.describe(appendSuffix(description, OPTIONAL_SUFFIX));
  }

  if (isDefaultField(field)) {
    const inner = normalizeField(field.unwrap());
    const description = field.description ?? inner.description;
    const suffix = buildDefaultSuffix(resolveDefaultValue(field));
    return inner.describe(appendSuffix(description, suffix));
  }

  if (isRecordField(field)) {
    return normalizeRecordField(field);
  }

  return field;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- mirrors ToolDefinition.inputSchema's own z.ZodObject<any>; zod v4's ZodRawShape types shape values as the bare core.$ZodType (no .describe()/.unwrap())
export function normalizeOpenAiSafeSchema(schema: z.ZodObject<any>): z.ZodObject<any> {
  const shape = schema.shape as Record<string, z.ZodTypeAny>;
  const normalizedShape = Object.fromEntries(Object.entries(shape).map(([key, field]) => [key, normalizeField(field)]));

  return z.object(normalizedShape);
}
