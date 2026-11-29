import Datastore from '@seald-io/nedb'

export interface IID {
    _id?: string
}

export interface IORM<T extends IID> extends IID {
    save(): Promise<T>
    delete(): Promise<void>
    toDocument(): T
}

export class ORMError extends Error {
    constructor(message: string) {
        super(message)
        this.name = 'ORMError'
    }
}

export class UpdateFailedError extends ORMError {}

export class DeleteFailedError extends ORMError {}

export class SerializationError extends ORMError {}

export class ORM<T extends IID> implements IORM<T> {
    private static database: Datastore
    _id?: string

    constructor(t: T) {
        if (t._id) this._id = t._id
    }

    async save(): Promise<T> {
        const db = await ORM.getDatabase()
        if (this._id) {
            const { numAffected } = await db.updateAsync<T, Datastore.UpdateOptions>(
                { _id: this._id },
                this.toDocument(),
                {}
            )
            if (numAffected !== 1) throw new UpdateFailedError(`${numAffected} documents updated instead of one.`)
            return this.toDocument()
        }
        const inserted = await db.insertAsync<T>(this.toDocument())
        this._id = inserted._id
        return inserted
    }

    async delete(): Promise<void> {
        if (!this._id) return
        const db = await ORM.getDatabase()
        const deleted = await db.removeAsync({ _id: this._id }, { multi: false })
        if (deleted !== 1) throw new DeleteFailedError(`Could not delete the document with _id=${this._id}`)
        this._id = undefined
    }

    toDocument(): T {
        try {
            return structuredClone(this) as unknown as T
        } catch (error) {
            const reason = error instanceof Error ? error.message : String(error)
            throw new SerializationError(`Could not serialize document: ${reason}`)
        }
    }

    static async getDatabase<T extends IID = IID>(): Promise<Datastore<T>> {
        if (!ORM.database) {
            ORM.database = new Datastore({
                filename: 'data/datafile.json',
                autoload: true
            })
        }
        await ORM.database.autoloadPromise
        return ORM.database as Datastore<T>
    }

    static async find<T>(query?: Partial<T>, projection?: Partial<T>): Promise<T[]> {
        const db = await ORM.getDatabase()
        const docs = await db.findAsync(query, projection)
        return docs as unknown as T[]
    }

    static async findOne<T>(query: Partial<T>, projection?: Partial<T>): Promise<T | null> {
        const db = await ORM.getDatabase()
        const doc = await db.findOneAsync(query, projection)
        return (doc ?? null) as unknown as T | null
    }

    static async update<T>(query: Partial<T>, update: Partial<T>, options?: Datastore.UpdateOptions): Promise<number> {
        const db = await ORM.getDatabase()
        const { numAffected } = await db.updateAsync<IID, Datastore.UpdateOptions>(
            query,
            { $set: update },
            {
                multi: true,
                ...options
            }
        )
        return numAffected
    }

    static async remove<T>(query: Partial<T>, options?: Datastore.RemoveOptions): Promise<number> {
        const db = await ORM.getDatabase()
        return db.removeAsync(query, {
            multi: true,
            ...options
        })
    }

    static async findById<T>(id: string, projection?: Partial<T>): Promise<T | null> {
        const db = await ORM.getDatabase()
        const doc = await db.findOneAsync({ _id: id }, projection)
        return (doc ?? null) as unknown as T | null
    }

    static async count<T>(condition?: Partial<T>): Promise<number> {
        const db = await ORM.getDatabase()
        return (await db.countAsync(condition)) as number
    }
}
