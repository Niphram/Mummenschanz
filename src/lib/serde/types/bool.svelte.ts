import {
	DESERIALIZE_SYMBOL,
	SERIALIZE_SYMBOL,
	type Serializable,
} from '../interfaces';

export class BoolWrapper implements Serializable {
	value: boolean;

	constructor(
		value: boolean,
		public readonly options: BooleanOptions,
	) {
		this.value = $state(value);
	}

	clone() {
		return new BoolWrapper(this.value, this.options);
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

type BooleanOptions = Readonly<{
	nonDirty: boolean;
}>;

const DEFAULT_OPTIONS: BooleanOptions = {
	nonDirty: false,
};

export function boolean(value: boolean, options?: Partial<BooleanOptions>) {
	return new BoolWrapper(value, Object.assign({}, DEFAULT_OPTIONS, options));
}

export class MappedBoolWrapper<T> extends BoolWrapper {
	constructor(value: boolean, map: (value: boolean) => T) {
		super(value, DEFAULT_OPTIONS);

		this.mapped = $derived(map(this.value));
	}

	readonly mapped: T;
}
