import { faker } from '@faker-js/faker';
import { describe, expect, it } from 'vite-plus/test';

import { DESERIALIZE_SYMBOL, SERIALIZE_SYMBOL } from '#lib/serde/index.js';

import { date, DateWrapper } from './date.svelte';

describe('DateWrapper', () => {
	describe('date factory', () => {
		it('should return instance of DateWrapper', () => {
			const instance = date(faker.date.anytime());

			expect(instance).toBeInstanceOf(DateWrapper);
		});

		it('should set default options', () => {
			const instance = date(faker.date.anytime());

			expect(instance.options).toStrictEqual({
				optional: false,
			});
		});
	});

	describe('clone', () => {
		it('should return a new instance with the same state', () => {
			const instance = date(faker.date.anytime(), {
				optional: faker.datatype.boolean(),
			});

			const clone = instance.clone();

			expect(clone).not.toBe(instance);
			expect(clone.value).toEqual(instance.value);
			expect(clone.options).toStrictEqual(instance.options);
		});
	});

	describe('serialize', () => {
		it('should return the value as a string', () => {
			const instance = date(faker.date.anytime());

			const serialized = instance[SERIALIZE_SYMBOL]();

			expect(serialized).toEqual(instance.value.toISOString());
			expect(serialized).toBeTypeOf('string');
		});
	});

	describe('deserialize', () => {
		it('should replace value', () => {
			const d = faker.date.anytime();
			const instance = date(new Date());

			instance[DESERIALIZE_SYMBOL](d.toISOString());

			expect(instance.value).toEqual(d);
		});

		it('should only accept strings', () => {
			const d = faker.date.anytime();
			const instance = date(d);

			instance[DESERIALIZE_SYMBOL](15);

			expect(instance.value).toBe(d);
		});

		it('should allow null if options.optional is true', () => {
			const instance = date(new Date(), { optional: true });

			instance[DESERIALIZE_SYMBOL](null);

			expect(instance.value).toBeUndefined();
		});

		it('should now allow null if options.optional is false', () => {
			const d = faker.date.anytime();
			const instance = date(d);

			instance[DESERIALIZE_SYMBOL](null);

			expect(instance.value).toBe(d);
		});
	});
});
