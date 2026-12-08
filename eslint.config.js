const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier/flat');

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  { ignores: ['dist/*', '.expo/*', 'node_modules/*', 'android/*', 'ios/*'] },
  {
    files: ['jest.setup.js'],
    languageOptions: { globals: { jest: 'readonly', beforeEach: 'readonly' } },
  },
  {
    // Las dependencias van hacia adentro: features -> design-system -> core.
    rules: {
      'import/no-restricted-paths': [
        'error',
        {
          zones: [
            {
              target: './src/core',
              from: ['./src/design-system', './src/features'],
              message: 'core es la capa base: no puede importar design-system ni features.',
            },
            {
              target: './src/design-system',
              from: './src/features',
              message: 'design-system no puede depender de las features.',
            },
            // Capas internas de cada feature: ui -> application -> data -> domain.
            {
              target: './src/features/*/domain',
              from: [
                './src/features/*/data',
                './src/features/*/application',
                './src/features/*/ui',
              ],
              message: 'domain es la capa base de la feature: no importa data, application ni ui.',
            },
            {
              target: './src/features/*/data',
              from: ['./src/features/*/application', './src/features/*/ui'],
              message: 'data no puede depender de application ni de ui.',
            },
            {
              target: './src/features/*/application',
              from: './src/features/*/ui',
              message: 'application no puede depender de ui.',
            },
            {
              target: ['./src/features/*/application', './src/features/*/ui'],
              from: './src/core/supabase',
              message: 'Solo la capa data habla con Supabase: pasá por un repositorio.',
            },
          ],
        },
      ],
    },
  },
  {
    // Regla D de SOLID: solo la capa data (y core) conoce el cliente de Supabase.
    files: [
      'src/app/**',
      'src/design-system/**',
      'src/features/*/ui/**',
      'src/features/*/application/**',
      'src/features/*/domain/**',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@supabase/*'],
              message: 'El cliente de Supabase va solo en la capa data: usá un repositorio.',
            },
          ],
        },
      ],
    },
  },
  {
    // La UI no llama acciones de sesión de core (signIn/signUp/signOut): pasa por un caso de uso
    // de application, como hace logout. Repite el patrón de Supabase porque en flat config la
    // última configuración de una regla pisa a las anteriores (no se suman).
    files: ['src/app/**', 'src/design-system/**', 'src/features/*/ui/**'],
    ignores: [
      '**/*.test.ts',
      '**/*.test.tsx',
      // Pendiente de migrar a application (2026-12-08): no agregar archivos a esta lista.
      'src/features/auth/ui/LoginScreen.tsx',
      'src/features/auth/ui/SignUpScreen.tsx',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@supabase/*'],
              message: 'El cliente de Supabase va solo en la capa data: usá un repositorio.',
            },
            {
              group: ['@/core/auth/actions'],
              message:
                'La UI no llama signIn/signUp/signOut directo: usá un caso de uso de application.',
            },
          ],
        },
      ],
    },
  },
  {
    // domain es lógica pura: sin React, React Native ni módulos de Expo (se prueba sin mocks).
    files: ['src/features/*/domain/**'],
    ignores: ['**/*.test.ts', '**/*.test.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'react', message: 'domain es lógica pura: sin React.' },
            { name: 'react-native', message: 'domain es lógica pura: sin React Native.' },
          ],
          patterns: [
            { group: ['@supabase/*'], message: 'domain no conoce Supabase.' },
            { group: ['expo-*', 'expo'], message: 'domain es lógica pura: sin módulos de Expo.' },
          ],
        },
      ],
    },
  },
  {
    // Pantallas y componentes sin useEffect: los efectos (carga, suscripciones) viven en hooks
    // de application. Excepción: un `eslint-disable-next-line` con el motivo al lado.
    files: ['src/app/**', 'src/design-system/**', 'src/features/*/ui/**'],
    ignores: ['**/*.test.ts', '**/*.test.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "ImportSpecifier[imported.name='useEffect']",
          message: 'Sin useEffect en la UI: mové el efecto a un hook de application.',
        },
        {
          selector: "MemberExpression[object.name='React'][property.name='useEffect']",
          message: 'Sin useEffect en la UI: mové el efecto a un hook de application.',
        },
      ],
    },
  },
]);
