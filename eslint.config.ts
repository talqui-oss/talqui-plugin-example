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
  }
  // Optional: Specific configurations for different file types or folders
  // {
  //   files: ["**/*.js"],
  //   rules: {
  //     "@typescript-eslint/explicit-function-return-type": "off", // Example: disable a TS-specific rule for JS files
  //   },
  // }
);
