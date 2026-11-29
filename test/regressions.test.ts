import Datastore from '@seald-io/nedb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DeleteFailedError, type IID, ORM, SerializationError, UpdateFailedError } from '../src'
import { type IPerson, Person } from './person'

interface IEvent extends IID {
    at: Date
    nested: { value: string }
}

class Event extends ORM<IEvent> implements IEvent {
    at: Date
    nested: { value: string }

    constructor(event: IEvent) {
        super(event)
        this.at = event.at
        this.nested = event.nested
    }
}

describe('ORM regressions', () => {
    const originalGetDatabase = ORM.getDatabase
    let db: Datastore

    beforeEach(async () => {
        db = new Datastore({ inMemoryOnly: true })
        await db.loadDatabaseAsync()
        ORM.getDatabase = vi.fn(async () => db) as unknown as typeof ORM.getDatabase
    })

    afterEach(() => {
        ORM.getDatabase = originalGetDatabase
    })

    it('sets _id on the instance after insert and does not insert twice on repeated save', async () => {
        const person = new Person({ name: 'Luc', email: 'luc@luc.fr' })

        const saved = await person.save()

        expect(saved._id).toBeDefined()
        expect(person._id).toBe(saved._id)
        await person.save()
        expect(await db.countAsync({ name: 'Luc' })).toBe(1)
    })

    it('clears _id on delete so a second delete is harmless and a later save inserts', async () => {
        const person = new Person({ name: 'Luc', email: 'luc@luc.fr' })
        await person.save()

        await person.delete()

        expect(person._id).toBeUndefined()
        await expect(person.delete()).resolves.toBeUndefined()
        expect(await db.countAsync({})).toBe(0)
        await person.save()
        expect(await db.countAsync({})).toBe(1)
    })

    it('throws typed errors when an update or delete matches no document', async () => {
        const person = new Person({ _id: 'missing', name: 'Luc', email: 'luc@luc.fr' })

        await expect(person.save()).rejects.toBeInstanceOf(UpdateFailedError)
        await expect(person.delete()).rejects.toBeInstanceOf(DeleteFailedError)
    })

    it('returns null from findOne and findById when nothing matches', async () => {
        await expect(Person.findOne<IPerson>({ name: 'nobody' })).resolves.toBeNull()
        await expect(Person.findById<IPerson>('missing')).resolves.toBeNull()
    })

    it('toDocument returns a deep clone and preserves Date values', () => {
        const event = new Event({ at: new Date('2020-01-01T00:00:00.000Z'), nested: { value: 'original' } })

        const document = event.toDocument()

        expect(Object.prototype.toString.call(document.at)).toBe('[object Date]')
        expect(document.at.toISOString()).toBe('2020-01-01T00:00:00.000Z')
        document.nested.value = 'changed'
        expect(event.nested.value).toBe('original')
    })

    it('toDocument throws a typed error for values it cannot clone', () => {
        const person = new Person({ name: 'Luc', email: 'luc@luc.fr' }) as Person & { callback?: () => void }
        person.callback = () => undefined

        expect(() => person.toDocument()).toThrow(SerializationError)
    })
})
