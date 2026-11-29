import { afterEach, describe, expect, it, vi } from 'vitest'
import { DeleteFailedError, ORM, UpdateFailedError } from '../src'
import { Person } from './person'

describe('test edge cases for orm.ts', () => {
    const originalGetDatabase = ORM.getDatabase

    afterEach(() => {
        ORM.getDatabase = originalGetDatabase
    })

    it('should throw an error if update fails', async () => {
        const mockUpdate = vi.fn().mockResolvedValue({ numAffected: 0 })
        ORM.getDatabase = vi.fn().mockResolvedValue({ updateAsync: mockUpdate }) as typeof ORM.getDatabase
        const person = new Person({ _id: '123', name: 'Luc', email: 'luc@luc.fr' })
        await expect(person.save()).rejects.toThrow(UpdateFailedError)
        await expect(person.save()).rejects.toThrow('0 documents updated instead of one.')
    })

    it('should throw an error if delete fails', async () => {
        const mockRemove = vi.fn().mockResolvedValue(0)
        ORM.getDatabase = vi.fn().mockResolvedValue({ removeAsync: mockRemove }) as typeof ORM.getDatabase
        const person = new Person({ _id: '123', name: 'Luc', email: 'luc@luc.fr' })
        await expect(person.delete()).rejects.toThrow(DeleteFailedError)
        await expect(person.delete()).rejects.toThrow('Could not delete the document with _id=123')
    })

    it('should not touch the database when deleting an unsaved instance', async () => {
        const mockRemove = vi.fn()
        ORM.getDatabase = vi.fn().mockResolvedValue({ removeAsync: mockRemove }) as typeof ORM.getDatabase
        const person = new Person({ name: 'Luc', email: 'luc@luc.fr' })
        await expect(person.delete()).resolves.toBeUndefined()
        expect(mockRemove).not.toHaveBeenCalled()
    })
})
