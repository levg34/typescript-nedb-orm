# typescript-nedb-orm

ORM for [@seald-io/nedb](https://github.com/seald/nedb) written in TypeScript

[![E2E Tests](https://github.com/levg34/typescript-nedb-orm/actions/workflows/e2e-tests.yml/badge.svg)](https://github.com/levg34/typescript-nedb-orm/actions/workflows/e2e-tests.yml)
[![Node.js CI](https://github.com/levg34/typescript-nedb-orm/actions/workflows/node.js.yml/badge.svg)](https://github.com/levg34/typescript-nedb-orm/actions/workflows/node.js.yml)
[![codecov](https://codecov.io/gh/levg34/typescript-nedb-orm/graph/badge.svg?token=MDFK0S9ZBB)](https://codecov.io/gh/levg34/typescript-nedb-orm)
[![tooling: Biome](https://img.shields.io/badge/tooling-Biome-60a5fa.svg?style=flat-square)](https://biomejs.dev/)

## How to install

```bash
npm install typescript-nedb-orm
```

or

```bash
yarn add typescript-nedb-orm
```

or

```bash
pnpm add typescript-nedb-orm
```

## Requirements

Node.js 22.12 or newer. The package ships CommonJS with TypeScript declarations and is built with TypeScript 7.

## How to use

Create an object extending ORM, parametrised with your class fields interface

Example:

```typescript
import { IID, ORM } from 'typescript-nedb-orm'

interface IPerson extends IID {
    name: string
    email: string
}

class Person extends ORM<IPerson> implements IPerson {
    name: string
    email: string
    constructor(person: IPerson) {
        super(person)
        this.name = person.name
        this.email = person.email
    }
}
```

Then, you can use it.

Create your object as you would normally:

```typescript
const person = new Person({
    name: 'Luc',
    email: 'luc@luc.fr'
})
```

Save your object:

```typescript
const savedPerson: IPerson = await person.save()
```

Fetch your objects in db:

```typescript
const retrievedPersons: IPerson[] = await Person.find<IPerson>({
    email: 'luc@luc.fr'
})
```

Delete your object:

```typescript
await person.delete()
```

Update your objects in db:

```typescript
const updated: number = await Person.update<IPerson>(
    {
        name: 'Luc'
    },
    {
        email: 'luc@new.fr'
    }
)
```

Remove your objects in db:

```typescript
const removed: number = await Person.remove<IPerson>({
    email: 'luc@new.fr'
})
```

Find one object in db:

```typescript
const found: IPerson | null = await Person.findOne<IPerson>({
    name: 'Luc'
})
```

Find an object by id in db:

```typescript
const foundById: IPerson | null = await Person.findById<IPerson>('kpOBxczJlr2R5S68')
```

Count the number of objects in db:

```typescript
const count: number = await Person.count<IPerson>()
```

### Important notes

- All ORM classes currently share a single datastore at `data/datafile.json`, resolved relative to the process working directory. Separate entity classes backed by different files are not supported yet (see the roadmap below).
- `save()` writes the generated `_id` back to the instance, so calling it twice on the same instance updates the existing document instead of inserting a duplicate.
- `delete()` removes the document and clears the instance `_id`. Deleting an instance that was never saved is a no-op, and saving it again afterwards inserts a new document.
- `toDocument()` returns a deep clone created with `structuredClone`; values that cannot be cloned (for example functions) throw a `SerializationError`.
- Failed updates and deletes reject with `UpdateFailedError` and `DeleteFailedError`, both subclasses of the exported `ORMError`.

Have fun! :)

## Development

```bash
npm install        # installs dependencies
npm run build      # builds lib/ (also runs automatically before npm pack/publish)
npm run hooks      # installs the git hooks (run once after cloning)
npm run typecheck  # type-check src and tests with tsc
npm test           # run the unit tests with Vitest
npm run test:watch # Vitest watch mode
npm run coverage   # Vitest coverage via @vitest/coverage-v8
npm run lint       # Biome check (lint + format check)
npm run format     # Biome check --write (format + safe fixes)
```

End-to-end checks install a tarball built from the current checkout into the `e2e/` projects:

```bash
npm run build
npm pack --pack-destination .
./e2e/run-e2e-tests.sh typescript-nedb-orm-1.7.0.tgz
```

## Project Roadmap

This roadmap outlines the vision I have for the future of TypeScript-NEDB-ORM. It provides insights into my current focus and the improvements I'm planning. While I aim to stick to this roadmap, priorities might shift based on feedback and challenges that arise.

### Planned Features & Improvements

#### 1. **Support for Multiple Classes**

**Issue**: [#2](https://github.com/levg34/typescript-nedb-orm/issues/2)

Description: I'm looking to enhance the ORM to allow usage with multiple classes. This would provide developers with more flexibility to create complex data structures and relationships.

Possible Approaches:

- Using multiple databases (files) and maintaining a map of the databases within the ORM class.
- Having a single database system with a protected class keyword or other distinguishing parameters.

I'm still considering the best approach to implement this. If you have any feedback or insights, your input would be invaluable. Please share your thoughts on the issue thread.

### Future Considerations

- **Enhanced Documentation**: I plan to add more tutorials, examples (ready to run in StackBlitz), and in-depth guides.
- **Extended Query Capabilities**: Aiming to provide more tools and flexibility in data retrieval and manipulation.

### Your Input Matters

Feedback and ideas from the community are always welcome. If you have suggestions or want to contribute to a feature on the roadmap, please follow the contribution guidelines or open a new issue for discussion.

## Contributing

Thank you for your interest in contributing to the TypeScript-NEDB-ORM! Contributions are valued and help enhance this project.

### How to Contribute

1. Fork the repository and create your branch from `main`.
2. Clone the forked repository to your local machine.
3. Install the required dependencies using `npm install`, then run `npm run hooks` once to enable the git hooks.
4. Make your changes, following these coding style guidelines:
    - No semicolon at the end of lines.
    - Use single quotes instead of double quotes.
    - Indent with 4 spaces for TS and JS files, and 2 spaces for JSON or HTML.
    - You can run `npm run format` to format your code before pushing.
5. Ensure that the code passes the coverage requirements:
    - Add tests for the changes made.
    - Run `npm run coverage` to check if the code passes the coverage requirements.
6. Ensure that the code passes the type and lint checks:
    - Run `npm run typecheck`
    - Run `npm run lint`
7. Update the documentation (`README.md`) to reflect your changes.
8. Commit your changes and push them to your forked repository.
9. Create a pull request to the `main` branch of the original repository.

### Reporting Issues

If you encounter any issues or have suggestions, please [open an issue](https://github.com/levg34/typescript-nedb-orm/issues) on GitHub.

Thank you for your contributions! This project is maintained by one person, and your efforts are greatly appreciated.

## License

This project is licensed under the [GNU General Public License v3.0 (GPLv3)](https://www.gnu.org/licenses/gpl-3.0.en.html) - see the [LICENSE](LICENSE) file for details.
