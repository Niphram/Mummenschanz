import {
	DESERIALIZE_SYMBOL,
	SERIALIZE_SYMBOL,
	type Serializable,
} from '../interfaces';
import type { Option } from '../optional';

export class DateWrapper<IsOptional extends boolean> implements Serializable {
	value: Option<Date, IsOptional>;

	constructor(
		value: Option<Date, IsOptional>,
		public readonly options: DateOptions<IsOptional>,
	) {
		this.value = $state(value);
	}

	clone() {
		const value = this.value ? new Date(this.value) : undefined;
		return new DateWrapper(value as Option<Date, IsOptional>, this.options);
	}

	[SERIALIZE_SYMBOL](): unknown {
		return this.value?.toISOString() ?? null; // serialize undefined as null
	}

	[DESERIALIZE_SYMBOL](value: unknown) {
		if (value === null && this.options.optional) {
			this.value = undefined as Option<Date, IsOptional>;
		} else if (typeof value === 'string') {
			this.value = new Date(value);
		}
	}
}

type DateOptions<IsOptional extends boolean> = Readonly<{
	/**
	 * @default false
	 */
	optional: IsOptional;
}>;

const DEFAULT_OPTIONS: DateOptions<boolean> = {
	optional: false,
};

export function date<IsOptional extends boolean = false>(
	value: Option<Date, IsOptional>,
	options?: Partial<DateOptions<IsOptional>>,
) {
	return new DateWrapper(value, Object.assign({}, DEFAULT_OPTIONS, options));
}
