import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const here = import.meta.url;
const read = (file: string) => readFileSync(new URL('../' + file, here), 'utf8');

/** Everything that writes a sentence under a field or under a section's heading. */
const SENTENCES = [
	'field/FieldRoot.svelte',
	'fieldset/FieldsetRoot.svelte',
	'field-group/FieldGroup.svelte',
	'field-group/FieldLine.svelte',
	'list-query/MoneyRangeFacet.svelte',
	'postcode-city/PostcodeCity.svelte'
];

describe('the width of a sentence', () => {
	it.each(SENTENCES)('%s caps its lines with the shared measure', (file) => {
		const source = read(file);
		expect(source).toMatch(/--au-field-line-width,\s*60ch\)/);
		expect(source, 'a cap of its own').not.toMatch(/max-w-\[\d+ch\]|max-width:\s*\d+ch/);
	});
});
