// Safety net: the integration tests EMPTY every table. Refuse to run on anything
// that does not look like a test database.
const url = process.env.DATABASE_URL ?? '';
const databaseName = url.split('?')[0].split('/').pop() ?? '';

if (!/(test|ci)$/i.test(databaseName)) {
  throw new Error(
    `Refusing to run the integration tests on the database "${databaseName}". ` +
      'Its name must end with "test" or "ci".',
  );
}