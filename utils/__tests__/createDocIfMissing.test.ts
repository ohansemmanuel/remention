/**
 * @jest-environment node
 */
import { createDocIfMissing } from '../createDocIfMissing';

const makeRef = (create: jest.Mock) => ({ create });

describe('createDocIfMissing', () => {
  it('creates the document when it is missing', async () => {
    const create = jest.fn().mockResolvedValue(undefined);

    await expect(createDocIfMissing(makeRef(create), { a: 1 })).resolves.toBe(true);
    expect(create).toHaveBeenCalledWith({ a: 1 });
  });

  it.each([6, 'already-exists'])(
    'leaves an existing document untouched (error code %s)',
    async (code) => {
      const create = jest.fn().mockRejectedValue(Object.assign(new Error('exists'), { code }));

      await expect(createDocIfMissing(makeRef(create), { a: 1 })).resolves.toBe(false);
    }
  );

  it('rethrows other errors', async () => {
    const create = jest.fn().mockRejectedValue(Object.assign(new Error('denied'), { code: 7 }));

    await expect(createDocIfMissing(makeRef(create), { a: 1 })).rejects.toThrow('denied');
  });
});
