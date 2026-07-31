import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  /**
   * Global ignores (standalone object = globally ignored by ESLint)
   */
  {
    ignores: [
      "**/dist/**",
      "**/build/**",
      "**/coverage/**",
      "**/node_modules/**",
      "**/__tests__/**",
      "**/commitlint.config.js",
      "**/jest.config.js",
      "**/prettier.config.js",
      "**/prettierrc.json",
    ],
  },
  /**
   * Configuration for the API app
   */
  {
    files: ["**/apps/api/**/*.{js,jsx,ts,tsx,cjs,mjs}"],
    extends: [
      tseslint.configs.recommended, // Recommended rules from typescript-eslint
      // Add other configurations as needed, e.g., 'eslint:recommended'
    ],
    languageOptions: {
      parserOptions: {
        projectService: true,
      },
      globals: {
        ...globals.node,
      },
    },
    rules: {
      "no-multi-spaces": ["error"],
      "no-unused-vars": "off", // Turn off base rule
      // The public boilerplate intentionally uses `console.*` for logging.
      "no-console": "off",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_" },
      ],
      "newline-per-chained-call": ["error", { ignoreChainWithDepth: 5 }],
      "max-len": [
        "error",
        {
          code: 500,
          tabWidth: 2,
          ignoreComments: true,
          ignoreTrailingComments: true,
          ignoreUrls: true,
        },
      ],
      "no-prototype-builtins": "off",
      quotes: ["error", "single"],
      semi: ["error", "always"],
      indent: "off",
    },
  },
  /**
   * MCP tool schemas must not use .optional()/.default()/.record()/z.unknown()/
   * z.any()/nested z.object() — OpenAI's strict function-calling mode requires
   * every property in `required` (which .optional()/.default() drop the field
   * from), rejects the `propertyNames` keyword that zod always emits for
   * .record() (`'propertyNames' is not permitted`), and requires
   * `additionalProperties: false` on every single object plus a `type` key on
   * every schema node — which rules out ANY dynamic/arbitrary-key object
   * entirely (z.record(), z.object({}).catchall(...), z.unknown(), z.any() all
   * produce one of these). There is no JSON-Schema-shape workaround for a
   * "free-form key/value map" in strict mode — full stop.
   *
   * For a field that needs arbitrary keys (e.g. CRM customFields), use
   * `z.string()` and document that the model must send a JSON-encoded object
   * string (e.g. '{"industry":"Tech"}'); parse it in the handler and throw a
   * ValidationError subclass if it doesn't parse to a plain object. For
   * optional/default semantics, make the field required and encode intent in
   * .describe() instead.
   *
   * ToolsRouter's normalizeOpenAiSafeSchema() tolerates a stray .optional()/
   * .default()/.record() as a safety net (mechanical rewrites that don't change
   * validation semantics), but NOT z.unknown()/z.any()/nested z.object() —
   * there's no safe automatic rewrite for those, so they're lint-only with no
   * runtime fallback. Authors should never rely on the safety net for the
   * first three either — hence `error`, not `warn`, across the board.
   */
  {
    files: ["**/apps/api/src/@infra/http/mcp/tools/**/*.tool.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "CallExpression[callee.property.name=/^(optional|default)$/]",
          message:
            'Do not use .optional()/.default() on tool schema fields — OpenAI\'s strict mode requires every field in `required`. Make the field required and document intent in .describe() instead: "(Optional Field, send \\"\\" for empty)" or "(Default value: X)".',
        },
        {
          selector: "CallExpression[callee.property.name='record']",
          message:
            'Do not use z.record() on tool schema fields — OpenAI\'s strict mode has no representation for dynamic-key objects (needs additionalProperties: false on every object). Use z.string() with a documented JSON-encoded-object format instead, and parse it in the handler.',
        },
        {
          selector: "CallExpression[callee.object.name='z'][callee.property.name=/^(unknown|any)$/]",
          message:
            "Do not use z.unknown()/z.any() on tool schema fields — they compile to a typeless {} schema, and OpenAI's strict mode requires every schema node to have a 'type'. Use a concrete type or union instead, e.g. z.union([z.string(), z.number(), z.boolean(), z.null()]).",
        },
        {
          selector:
            "CallExpression[callee.object.name='z'][callee.property.name='object']:not(VariableDeclarator > CallExpression[callee.object.name='z'][callee.property.name='object'])",
          message:
            'Do not nest z.object() inside a tool schema field — OpenAI\'s strict mode has no representation for dynamic-key objects, and even fixed-shape nested objects add complexity strict mode doesn\'t forgive. Only the top-level z.object({...}) that defines the whole tool schema is allowed. For arbitrary key/value data, use z.string() with a documented JSON-encoded-object format and parse it in the handler.',
        },
      ],
    },
  }
  // Optional: Specific configurations for different file types or folders
  // {
  //   files: ["**/*.js"],
  //   rules: {
  //     "@typescript-eslint/explicit-function-return-type": "off", // Example: disable a TS-specific rule for JS files
  //   },
  // }
);
