import type { FileFormat } from '../../types/file';

/**
 * The per-pair content for the conversion pages.
 *
 * Split out of `conversions.ts` because of a measured problem rather than for
 * tidiness. The twenty pages were generated from one template with the format
 * names substituted, and half the pairs had no pair-specific text at all: a
 * five-word-shingle comparison put 99 of the 190 pairings above 0.5 similarity
 * and the worst at 0.695. Twenty pages that differ only in substituted nouns is
 * the shape Google's scaled-content-abuse policy describes, and the risk is the
 * whole section, not one page.
 *
 * So every pair gets its own reason-to-exist, its own technical caveats, and a
 * worked example. The examples are the important part: they are what someone
 * searching for this conversion actually wants to see, they cannot be templated,
 * and `seo.test.ts` runs the real `convert()` over each input and fails if the
 * documented output is not what the converter produces. Content that claims to
 * show the tool's behaviour has to be checked against the tool.
 */

export interface ConversionExample {
  /** What the input demonstrates, in a few words. */
  caption: string;
  input: string;
  /** Expected output. Asserted against the real converter, not trusted. */
  output: string;
}

export interface PairContent {
  /** Why someone reaches for this conversion. Specific, not filler. */
  context: string;
  /** Technical caveats particular to this direction. */
  caveats: string[];
  example: ConversionExample;
  /** One question only this pair raises, beyond the shared four. */
  question: string;
  answer: string;
}

export function pairKey(from: FileFormat, to: FileFormat): string {
  return `${from}->${to}`;
}

/**
 * Note on the examples: each is the smallest input that still shows the thing
 * the surrounding prose claims. A larger sample would read as padding, and a
 * smaller one would not demonstrate the caveat it sits next to.
 */
export const PAIR_CONTENT: Record<string, PairContent> = {
  'json->yaml': {
    context:
      'Kubernetes, Docker Compose, GitHub Actions and Ansible all read YAML, while almost everything that generates configuration emits JSON. This conversion is the usual last step before a manifest goes into a repository, and the reason the result is reviewed by a human is that YAML is the format people are expected to edit afterwards.',
    caveats: [
      'Integers beyond 2^53 lose precision. JSON numbers are IEEE 754 doubles, so a 19-digit identifier has already been rounded before YAML ever sees it — the loss happens on read, not on write, and no converter can recover it.',
      'YAML has no spelling for Infinity or NaN. JSON has no way to express them either, so this only matters if the JSON came from a non-conforming producer.',
      'Strings that look like other types get quoted. `"true"`, `"1.0"` and `"null"` are emitted with quotes, because a YAML parser would otherwise read them back as a boolean, a float and a null.',
    ],
    example: {
      caption: 'A string that must stay a string, and one that need not be',
      input: '{\n  "port": 8080,\n  "version": "1.0",\n  "debug": false\n}',
      output: 'port: 8080\nversion: "1.0"\ndebug: false',
    },
    question: 'Why did my version number gain quotes?',
    answer:
      'Because `1.0` unquoted is a YAML float, and reading it back would give you the number 1 rather than the string "1.0". The quotes are what preserve the value you started with. Anything whose unquoted form a YAML parser would interpret as a different type is quoted for the same reason.',
  },

  'yaml->json': {
    context:
      'Almost every parser, schema validator and HTTP API speaks JSON. When a tool rejects your YAML — a CI step, a linter, an SDK that only accepts a JSON body — converting it is faster than arguing with the tool. It is also the way to find out what your YAML actually says, since anchors and merge keys are expanded in the output.',
    caveats: [
      'Anchors and aliases are expanded to their values. `&defaults` / `*defaults` becomes the same content repeated at each use site: the data survives, the sharing does not, and the output can be noticeably larger than the input.',
      'Comments are dropped. JSON has no syntax for them, so any explanation of *why* a value is what it is exists only in the YAML.',
      'Duplicate keys in the source resolve to the last one seen, which is what the YAML spec requires but is worth knowing before you use the JSON as the source of truth.',
    ],
    example: {
      caption: 'An anchor expanded at its use site',
      input: 'defaults: &defaults\n  retries: 3\nstaging:\n  <<: *defaults\n  host: stage.internal',
      output:
        '{\n  "defaults": {\n    "retries": 3\n  },\n  "staging": {\n    "retries": 3,\n    "host": "stage.internal"\n  }\n}',
    },
    question: 'What happens to my anchors and merge keys?',
    answer:
      'They are resolved. The `<<: *defaults` merge above becomes the keys it referenced, written out in place. Every value your YAML described is present in the JSON — but the JSON no longer records that two blocks shared a definition, so editing the result means editing each copy.',
  },

  'json->csv': {
    context:
      'An array of records is a table whether or not it is stored as one. Converting makes it something a spreadsheet, a BI tool, or a colleague without a terminal can open — which is usually the actual goal when someone asks for "the data as a file".',
    caveats: [
      'Only an array at the root has a table shape. An object at the root has no rows, and the converter says so rather than inventing a single-row table from its keys.',
      'Columns are the union of the keys across every row, so a record missing a key gets an empty cell rather than shifting the row left. This is the failure mode of hand-written scripts and the reason the column count is worth checking.',
      'A nested object or array in a cell is serialised as JSON text, because a CSV cell holds exactly one value. Every occurrence appears in the warnings.',
    ],
    example: {
      caption: 'A missing key becomes an empty cell, not a shifted row',
      input: '[\n  { "id": 1, "name": "Ada", "team": "core" },\n  { "id": 2, "name": "Grace" }\n]',
      output: 'id,name,team\n1,Ada,core\n2,Grace,',
    },
    question: 'What happens to nested objects?',
    answer:
      'They are written into the cell as JSON text, and listed in the loss report. A CSV cell cannot hold structure, so the alternatives are text, a flattened `a.b.c` column set, or dropping the value — and silently dropping it is the one option that would make the file lie about your data.',
  },

  'json->xml': {
    context:
      'Older enterprise systems, SOAP endpoints, banking interfaces and a great many government APIs still require XML. If you are integrating with one, this is the shape it wants, and the mismatch you have to resolve is that JSON has arrays and XML does not.',
    caveats: [
      'XML requires exactly one root element. An array at the root is wrapped in a generated element, and the wrapper name appears in the warnings so you can match it to what the receiving schema expects.',
      'XML has no array type. Repeated sibling elements are the closest equivalent, which means a one-element array and a plain value produce identical XML and are indistinguishable on the way back.',
      'Keys that are not valid XML names — starting with a digit, or containing a space — are rewritten, because an element cannot be named `2024 total`.',
    ],
    example: {
      caption: 'An array becoming repeated elements under a generated root',
      input: '{ "tags": ["red", "blue"] }',
      output: '<root>\n  <tags>red</tags>\n  <tags>blue</tags>\n</root>',
    },
    question: 'How is a JSON array represented in XML?',
    answer:
      'As repeated sibling elements sharing one name, which is the conventional mapping and the only one XML allows. The consequence is worth stating plainly: `{"tags": ["red"]}` and `{"tags": "red"}` produce the same XML, so a round trip cannot tell you which one you started with.',
  },

  'json->markdown': {
    context:
      'Putting data into a README, a pull request description, an issue or a wiki page, where a rendered table is read at a glance and a fenced JSON block is scrolled past. Useful for API examples, comparison tables and anything a reviewer needs to actually look at.',
    caveats: [
      'An array of flat objects becomes a table. Anything else becomes a fenced JSON code block — the converter tells you which it did rather than producing a table with one strange column.',
      'Pipe characters inside a value are escaped, so a cell containing `a|b` cannot break out of its column and shift every heading after it.',
      'Column order follows the first record. Keys that appear only in later records are appended, which keeps the common case stable and predictable.',
    ],
    example: {
      caption: 'A pipe inside a value, escaped so the table survives',
      input: '[\n  { "cmd": "ls | wc", "note": "count" }\n]',
      output: '| cmd | note |\n| --- | --- |\n| ls \\| wc | count |',
    },
    question: 'Will my table render on GitHub?',
    answer:
      'Yes. The output is GitHub Flavored Markdown pipe-table syntax, with the header separator row every renderer requires, and pipes inside values escaped as `\\|`. Paste it into a README, an issue or a PR description and it renders as a table.',
  },

  'yaml->xml': {
    context:
      'Migrating configuration into a system that predates YAML — an application server, a build tool with an XML descriptor, an integration that will only accept a schema-validated document. In practice this is two conversions, and knowing that explains most of the surprises.',
    caveats: [
      'Anchors are expanded before anything else happens, so a shared block appears in full at each use site in the XML.',
      'Every JSON-to-XML limitation applies, because YAML is read into the same data model first: one root element, no array type, and element names rewritten where a key is not a valid XML name.',
      'YAML types with no XML equivalent — dates, explicit tags like `!!binary` — are written as their string forms.',
    ],
    example: {
      caption: 'A YAML sequence, expanded into repeated elements',
      input: 'hosts:\n  - alpha\n  - beta',
      output: '<root>\n  <hosts>alpha</hosts>\n  <hosts>beta</hosts>\n</root>',
    },
    question: 'Is this different from converting YAML to JSON and then to XML?',
    answer:
      'No, and it is worth being clear about that: YAML is parsed into the same in-memory structure JSON produces, then written as XML. Doing it in one step saves you a file, not a category of loss — the caveats are the union of both conversions.',
  },

  'yaml->csv': {
    context:
      'A YAML file holding a list of records — test fixtures, seed data, an inventory, a list of environments — becomes something you can sort, filter, pivot, or hand to someone who works in a spreadsheet.',
    caveats: [
      'Only a sequence of flat mappings at the root converts cleanly. A mapping at the root describes one thing, not a list of things, and has no rows.',
      'Anchors are expanded first, so a record that inherited from a shared block comes out with those columns filled in rather than empty.',
      'Nested mappings inside a record are serialised into the cell, because a CSV cell holds one value.',
    ],
    example: {
      caption: 'A sequence of mappings becoming rows',
      input: '- env: prod\n  replicas: 3\n- env: staging\n  replicas: 1',
      output: 'env,replicas\nprod,3\nstaging,1',
    },
    question: 'My YAML is a mapping, not a list. Why is there no table?',
    answer:
      'Because a mapping at the root is a single record, and a CSV of one row with a column per key is almost never what you wanted. Wrap it in a sequence — a single `-` in front of the first key — if a one-row table is genuinely the goal.',
  },

  'yaml->markdown': {
    context:
      'Turning configuration or fixture data into a table for documentation, a runbook, or a design doc — the cases where the point is that a person reads it and a machine does not.',
    caveats: [
      'A sequence of flat mappings becomes a table. Other shapes become a fenced code block instead of a misleading one-column table.',
      'Comments are lost, which matters more here than elsewhere: a YAML comment is often the explanation you wanted in the document, and it has to be re-added by hand.',
      'Pipes inside values are escaped so a cell cannot break the table.',
    ],
    example: {
      caption: 'Fixture data as a documentation table',
      input: '- name: timeout\n  default: 30s\n- name: retries\n  default: 3',
      output: '| name | default |\n| --- | --- |\n| timeout | 30s |\n| retries | 3 |',
    },
    question: 'Are my YAML comments carried into the Markdown?',
    answer:
      'No. Comments are not part of the parsed data, so nothing downstream of the parser can see them. This is the one conversion where that regularly loses something you wanted, because a comment explaining a default is exactly the prose a document needs — copy it across by hand.',
  },

  'xml->json': {
    context:
      'A legacy service replies in XML and your code would rather hold objects than walk a DOM. Converting once at the boundary is smaller and easier to test than teaching an entire codebase XPath, and it is the standard shape of an adapter around an old integration.',
    caveats: [
      'Attributes and child elements share one namespace in JSON. Attributes are prefixed `@_` so `<a id="1"><id>2</id></a>` does not collapse two different things into one key.',
      'Element order is not preserved. JSON object keys are unordered by specification, so a document whose meaning depends on sequence needs an array, which means the source XML was already relying on something JSON cannot express.',
      'Mixed content — text and elements interleaved inside one element — has no clean JSON equivalent, and is the case most likely to lose something. It is reported rather than quietly flattened.',
      'Numeric-looking text becomes a number. XML has no types of its own, so `<id>2</id>` and `id="1"` both arrive as JSON numbers — usually what you want, and wrong for an identifier like `007`. Turn type inference off when a field is a reference rather than a quantity.',
    ],
    example: {
      caption: 'An attribute and a child element of the same name, kept apart',
      input: '<item id="1"><id>2</id></item>',
      output: '{\n  "item": {\n    "id": 2,\n    "@_id": 1\n  }\n}',
    },
    question: 'Why are attributes prefixed with @_?',
    answer:
      'To keep them distinguishable from child elements. XML allows an attribute and an element to share a name — the example above has both an `id` attribute and an `id` element — and without a prefix one would silently overwrite the other. The prefix is a widely used convention, and it makes the mapping reversible.',
  },

  'xml->yaml': {
    context:
      'Moving an old XML configuration to the YAML a newer version of the same tool expects. Common when a project migrates from Ant or an XML-descriptor build to something modern, and someone has to port the settings without retyping them.',
    caveats: [
      'The same attribute prefixing as XML to JSON: attributes become `@_`-prefixed keys, because YAML has no separate notion of an attribute either.',
      'Element order is not preserved, for the same reason it is not in JSON — the intermediate structure is a mapping.',
      'The result is usually worth hand-editing. A mechanical conversion is correct but reads like translated XML, and YAML is a format people maintain by hand.',
      'Numeric-looking values become numbers, attributes included: `port="80"` arrives as `80`. XML carries no types, so this is inference, not translation.',
    ],
    example: {
      caption: 'A nested element with an attribute',
      input: '<server port="80"><host>localhost</host></server>',
      output: 'server:\n  host: localhost\n  "@_port": 80',
    },
    question: 'Why is my port a number when the XML said port="80"?',
    answer:
      'Because XML has no types of its own, so the converter infers them from the text, and `80` reads as a number. That is right for a port and wrong for a zero-padded reference like `007`, which would lose its leading zeros. Turn type inference off in the conversion panel when a field is an identifier.',
  },

  'xml->csv': {
    context:
      'An XML export — a product feed, a bank statement, a government dataset, an RSS archive — that you need in a spreadsheet or a database import. These files are usually one repeated element under a root, which is exactly a table.',
    caveats: [
      'Only a flat list of repeated elements converts cleanly. A deeply nested document has no single obvious row, and the converter reports that rather than guessing which level you meant.',
      'Attributes become columns alongside elements, `@_`-prefixed, so nothing is dropped just because the producer chose an attribute over a child element. Columns follow the elements first, then the attributes.',
      'Records that omit an element get an empty cell, with columns taken from the union across all records.',
    ],
    example: {
      caption: 'Repeated elements becoming rows, attributes becoming columns',
      input: '<rows>\n  <row id="1"><qty>5</qty></row>\n  <row id="2"><qty>9</qty></row>\n</rows>',
      output: 'qty,@_id\n5,1\n9,2',
    },
    question: 'My XML is deeply nested. Which level becomes the rows?',
    answer:
      'The converter looks for a repeated element and treats those as the records. If nesting means there is no unambiguous answer, it says so instead of guessing — a table built from the wrong level is worse than no table, because it looks plausible.',
  },

  'xml->markdown': {
    context:
      'Getting an XML payload into a document, a ticket or a code review, where the reason for showing it is that a person has to read it. Also a fast way to eyeball whether a feed contains what you expect.',
    caveats: [
      'A flat list of repeated elements becomes a table. Other documents become a fenced code block, which is more honest than a table with one column per level of nesting.',
      'Attribute columns keep their `@_` prefix, which is correct but ugly in a document — rename the headers by hand if the table is going somewhere public.',
      'Pipes inside text values are escaped so the table structure holds.',
      'A single repeated element is not a list. One `<item>` parses as an object rather than an array, so a one-row document comes out as a fenced code block instead of a table.',
    ],
    example: {
      caption: 'A feed as a readable table',
      input: '<items>\n  <item><sku>A1</sku><qty>2</qty></item>\n</items>',
      output:
        '```json\n{\n  "items": {\n    "item": {\n      "sku": "A1",\n      "qty": 2\n    }\n  }\n}\n```',
    },
    question: 'Can I get rid of the @_ prefixes in the headers?',
    answer:
      'Not automatically — the prefix is what records that a value came from an attribute rather than an element, and dropping it in the converter would make two different things look identical. In a document it is safe to rename the header by hand, because nothing is going to parse it back.',
  },

  'csv->json': {
    context:
      'An export arrives as CSV and the API you are feeding wants JSON. This is the most common conversion in the set and the one most often got wrong by hand, because the interesting decisions — types, empty cells, duplicate headers — are all invisible until something downstream breaks.',
    caveats: [
      'Numbers and booleans become JSON types rather than strings, which is what almost everyone wants — but it means an identifier like `007` becomes `7`. If a column is an identifier rather than a quantity, check it.',
      'The header row becomes the object keys. A file with no header produces keys from the first row of data, which is worth noticing before you send it anywhere.',
      'An empty cell becomes an empty string, not `null`. The file does not distinguish "blank" from "absent", so inventing a null would be inventing information.',
    ],
    example: {
      caption: 'Type inference, including the case that catches people out',
      input: 'id,code,active\n1,007,true',
      output: '[\n  {\n    "id": 1,\n    "code": 7,\n    "active": true\n  }\n]',
    },
    question: 'How do I stop my zero-padded codes turning into numbers?',
    answer:
      'Turn type inference off in the conversion panel and every column comes through as a string, which is the right choice when the CSV holds identifiers — postcodes, SKUs, phone numbers, leading-zero references. The example above shows why: `007` becomes `7`, and the leading zeros cannot be recovered afterwards.',
  },

  'csv->yaml': {
    context:
      'Turning a spreadsheet of values into configuration a tool will read, without retyping it and introducing an indentation error at row forty. Common for seed data, fixtures, environment lists and anything a non-engineer maintains in a sheet.',
    caveats: [
      'Each row becomes a mapping inside a sequence, so the result is a list even when the CSV has one row.',
      'Type inference applies as it does for JSON: `true` becomes a boolean and `007` becomes `7` unless you turn it off.',
      'A cell containing `yes`, `no`, `on` or `off` is written unquoted. That is correct YAML 1.2, where those are plain strings — but a YAML 1.1 parser (PyYAML, Ruby Psych, several Java libraries) reads bare `yes` as `true`. Quote that column by hand if the file is going to one of those.',
    ],
    example: {
      caption: 'Rows as a sequence of mappings',
      input: 'name,enabled\nalpha,yes',
      output: '- name: alpha\n  enabled: yes',
    },
    question: 'Will a cell containing `yes` come back as a string?',
    answer:
      'It depends on what reads the file, which is worth knowing before relying on it. The output is `enabled: yes`, unquoted — a plain string under YAML 1.2, which is what modern parsers implement. Under YAML 1.1, which PyYAML and Ruby Psych still follow, bare `yes` is boolean `true`. Quote that column by hand if the consumer is one of those.',
  },

  'csv->xml': {
    context:
      'Feeding a spreadsheet into a system that only accepts XML — an EDI interface, a schema-validated upload, an older import job. Usually the last step before a file goes somewhere that will reject it on a technicality.',
    caveats: [
      'Rows are wrapped in a generated element name, because XML needs one root and each row needs an element. The names used appear in the warnings so you can compare them with the schema you are targeting.',
      'Headers that are not valid XML names are rewritten — a column called `2024 total` cannot become `<2024 total>`, so it is transformed and the change is reported.',
      'Values are written as text with the five XML entities escaped. No types are asserted, because a CSV does not carry any.',
    ],
    example: {
      caption: 'Rows wrapped, with an invalid header name rewritten',
      input: '2024 total,region\n42,EU',
      output:
        '<root>\n  <row>\n    <_2024_total>42</_2024_total>\n    <region>EU</region>\n  </row>\n</root>',
    },
    question: 'Can I control the row and root element names?',
    answer:
      'The generated names are reported in the warnings so you always know what you got, and the output is plain text you can adjust before sending it on. If the receiving schema demands particular names, that final rename is a search and replace rather than a re-conversion.',
  },

  'csv->markdown': {
    context:
      'Getting a spreadsheet into a README, a pull request, an issue or a wiki page as a table someone will actually read. The most reliably lossless conversion in the set, because both formats describe the same thing: rows and columns of text.',
    caveats: [
      'Pipe characters in cell values are escaped, so a cell containing `a|b` does not silently add a column and shift every heading after it.',
      'The header row becomes the table header and the separator row is generated, which is what every Markdown renderer requires.',
      'No types are inferred and nothing is reformatted — the text in a cell is the text in the table. That is why this conversion loses nothing.',
    ],
    example: {
      caption: 'A pipe in a value, escaped',
      input: 'command,purpose\n"ls | wc",count files',
      output: '| command | purpose |\n| --- | --- |\n| ls \\| wc | count files |',
    },
    question: 'Is CSV to Markdown really lossless?',
    answer:
      'For the values, yes — every cell arrives as the text it was, and this is one of only four conversions in the set that preserves everything. What Markdown does not carry is anything a spreadsheet added on top: formulas, number formats, merged cells and colours were never in the CSV either.',
  },

  'markdown->json': {
    context:
      'Pulling the tables out of documentation into data — a pricing table into a config, a matrix from a spec into fixtures, a checklist into something a script can iterate. The useful framing is extraction, not conversion.',
    caveats: [
      'Only the tables are converted. Prose, headings, lists and code blocks have no place in an array of objects and are not represented — this is the caveat to read first, because it is the one that surprises people.',
      'Each table becomes an array of objects keyed by its header row.',
      'A document with several tables produces several arrays. A document with none produces nothing, and the converter says so rather than returning an empty array as though the input had been empty.',
    ],
    example: {
      caption: 'A table extracted; the heading and prose around it are not',
      input: '## Limits\n\nSome prose.\n\n| key | max |\n| --- | --- |\n| size | 50 |',
      output: '[\n  {\n    "key": "size",\n    "max": "50"\n  }\n]',
    },
    question: 'Where did the rest of my document go?',
    answer:
      'It was not converted, and that is by design rather than an omission. A heading, a paragraph and a fenced code block have no representation in an array of objects — anything invented for them would be noise you then had to filter out. Only the tabular parts of a document are tabular data.',
  },

  'markdown->csv': {
    context:
      'Taking a table out of a README or a spec and into a spreadsheet, so it can be sorted, extended, or handed to someone who does not read Markdown. Faster and more reliable than selecting a rendered table and hoping the paste keeps its columns.',
    caveats: [
      'Only the tables convert. Prose, headings and code blocks are not represented in a CSV and are left behind.',
      'Escaped pipes are unescaped back to literal pipe characters, then quoted per CSV rules, so a cell that read `a \\| b` in Markdown comes out correct in a spreadsheet.',
      'Alignment markers in the separator row — `:---`, `---:` — are formatting, not data, and are dropped.',
    ],
    example: {
      caption: 'Alignment markers dropped, values kept',
      input: '| region | total |\n| :--- | ---: |\n| EU | 42 |',
      output: 'region,total\nEU,42',
    },
    question: 'What happens to column alignment?',
    answer:
      'It is dropped, because a CSV has no way to record it and no consumer that would use it. Alignment tells a Markdown renderer how to display a column; it says nothing about the values, so losing it loses no data.',
  },

  'markdown->yaml': {
    context:
      'Turning a documented table of settings into the configuration it describes — the case where a spec table and a config file have drifted apart and you want the document to be the source.',
    caveats: [
      'Only the tables convert; the surrounding document is not represented.',
      'Each table becomes a sequence of mappings keyed by the header row.',
      'Cell values stay strings unless type inference is on. A column of `true`/`false` in a document is often prose rather than booleans, so nothing is assumed.',
    ],
    example: {
      caption: 'A settings table as a sequence of mappings',
      input: '| key | value |\n| --- | --- |\n| timeout | 30 |',
      output: '- key: timeout\n  value: "30"',
    },
    question: 'Why is the number quoted?',
    answer:
      'Because a Markdown cell contains text, and turning `30` into a number is an assumption about a document that may have meant "30" as prose. Switch type inference on in the conversion panel if the table really does hold numbers — the converter would rather quote a number than change one.',
  },

  'markdown->xml': {
    context:
      'A narrower case than the rest: a documented table that has to be fed to something XML-shaped, usually an import job or a schema-validated interface, where the document is the only place the data exists.',
    caveats: [
      'Only the tables convert. The prose and headings around them are not represented.',
      'Each row becomes a repeated element under a generated root, with column headers as child element names.',
      'Headers that are not valid XML names are rewritten, so a column called `max size` becomes a usable element name and the change is reported.',
    ],
    example: {
      caption: 'A row as a repeated element, with the header rewritten',
      input: '| max size | unit |\n| --- | --- |\n| 50 | MB |',
      output:
        '<root>\n  <row>\n    <max_size>50</max_size>\n    <unit>MB</unit>\n  </row>\n</root>',
    },
    question: 'What happened to my column heading with a space in it?',
    answer:
      'It was rewritten, because `<max size>` is not a well-formed XML element name — no parser would accept it. The substitution is reported in the warnings so you can map it back to whatever the receiving schema calls that field.',
  },
};
