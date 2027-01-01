import {
	DESERIALIZE_SYMBOL,
	SERIALIZE_SYMBOL,
	type Serializable,
} from '../interfaces';

export class BoolWrapper implements Serializable {
	readonly nonDirty: boolean;

	value: boolean;

	constructor(value: boolean, nonDirty: boolean) {
		this.nonDirty = nonDirty;
		this.value = $state(value);
	}

	[SERIALIZE_SYMBOL](): unknown {
		return this.value;
	}

	[DESERIALIZE_SYMBOL](value: unknown) {
		if (typeof value === 'boolean') {
			this.value = value;
		}
	}
}

export function boolean(value: boolean, nonDirty = false) {
	return new BoolWrapper(value, nonDirty);
}

export class MappedBoolWrapper<T> extends BoolWrapper {
	constructor(value: boolean, map: (value: boolean) => T) {
		super(value, false);

		this.mapped = $derived(map(this.value));
	}

	readonly mapped: T;
}
