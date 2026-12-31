import { nanoid } from 'nanoid';

import { ClassSerializer, date, number, string } from '#lib/serde/index.js';

import type { SYSTEMS_MAP } from '.';
import { SyncData } from './sync';

export abstract class BaseCharacter extends ClassSerializer {
	// ID is always local to the specific device
	readonly id = string(nanoid());

	readonly name = string('Unnamed Character', { minLength: 1, maxLength: 100 });

	readonly system;

	readonly version;

	readonly updatedAt = date(new Date());

	sync = new SyncData();

	abstract get description(): string;

	constructor(system: keyof typeof SYSTEMS_MAP, version: number) {
		super();

		this.version = number(version);
		this.system = string(system);
	}
}
