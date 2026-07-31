import type { FileFormat } from '@/types/file';

export interface SampleFile {
  id: string;
  name: string;
  format: FileFormat;
  description: string;
  content: string;
}

/**
 * Small, well-formed samples so a first-time visitor can see the app work
 * without having a file to hand. Kept inline (a few KB total) rather than
 * fetched, so they work offline and cost no request.
 */
export const SAMPLE_FILES: SampleFile[] = [
  {
    id: 'sample-json',
    name: 'package.json',
    format: 'json',
    description: 'A nested object with arrays and mixed value types',
    content: `{
  "name": "fileviewer.dev",
  "version": "0.1.0",
  "private": true,
  "description": "A privacy-first viewer for JSON, YAML, XML, CSV and Markdown",
  "keywords": ["json", "yaml", "xml", "csv", "markdown", "viewer"],
  "engines": { "node": ">=20.19.0" },
  "scripts": {
    "dev": "vite",
    "build": "tsc -b --noEmit && vite build",
    "test": "vitest"
  },
  "features": {
    "clientSideOnly": true,
    "maxFileSizeMb": 50,
    "formats": [
      { "id": "json", "views": ["code", "tree", "table"] },
      { "id": "yaml", "views": ["code", "tree"] },
      { "id": "csv", "views": ["code", "table"] }
    ]
  }
}
`,
  },
  {
    id: 'sample-yaml',
    name: 'deployment.yaml',
    format: 'yaml',
    description: 'Anchors, lists and nested maps',
    content: `# Kubernetes-style manifest with anchors
apiVersion: apps/v1
kind: Deployment
metadata:
  name: fileview
  labels: &labels
    app: fileview
    tier: frontend
spec:
  replicas: 3
  selector:
    matchLabels: *labels
  template:
    metadata:
      labels: *labels
    spec:
      containers:
        - name: web
          image: ghcr.io/fileview/web:0.1.0
          ports:
            - containerPort: 8080
          resources:
            requests: { cpu: 100m, memory: 128Mi }
            limits: { cpu: 500m, memory: 512Mi }
          env:
            - name: NODE_ENV
              value: production
`,
  },
  {
    id: 'sample-xml',
    name: 'catalog.xml',
    format: 'xml',
    description: 'Attributes, nesting and repeated elements',
    content: `<?xml version="1.0" encoding="UTF-8"?>
<catalog updated="2026-01-14">
  <book id="bk101" available="true">
    <author>Gambardella, Matthew</author>
    <title>XML Developer's Guide</title>
    <genre>Computer</genre>
    <price currency="USD">44.95</price>
    <publish_date>2000-10-01</publish_date>
  </book>
  <book id="bk102" available="false">
    <author>Ralls, Kim</author>
    <title>Midnight Rain</title>
    <genre>Fantasy</genre>
    <price currency="USD">5.95</price>
    <publish_date>2000-12-16</publish_date>
  </book>
</catalog>
`,
  },
  {
    id: 'sample-csv',
    name: 'metrics.csv',
    format: 'csv',
    description: 'Headers, quoted fields and mixed types',
    content: `date,region,requests,p95_ms,error_rate,notes
2026-01-08,eu-west,148230,182,0.0021,"Cache warm, no incidents"
2026-01-09,eu-west,151044,176,0.0018,
2026-01-10,eu-west,139887,201,0.0043,"Brief upstream timeout, 12:04-12:09"
2026-01-08,us-east,203441,164,0.0012,
2026-01-09,us-east,219003,158,0.0011,
2026-01-10,us-east,211772,171,0.0026,"Deploy at 09:15"
`,
  },
  {
    id: 'sample-markdown',
    name: 'README.md',
    format: 'markdown',
    description: 'Front matter, headings, code and tables',
    content: `---
title: Getting started
tags: [docs, quickstart]
---

# fileviewer.dev

One viewer for **JSON**, **YAML**, **XML**, **CSV** and **Markdown**.

## Why

- Your files never leave the browser
- \`Cmd+K\` for everything
- Large files stay responsive

## Quick start

\`\`\`bash
pnpm install
pnpm dev
\`\`\`

## Supported formats

| Format   | Extensions        | Views              |
| -------- | ----------------- | ------------------ |
| JSON     | .json, .geojson   | Code, Tree, Table  |
| YAML     | .yaml, .yml       | Code, Tree         |
| CSV      | .csv, .tsv        | Code, Table        |

See the [documentation](https://fileviewer.dev/docs) for more.
`,
  },
];

export function getSample(id: string): SampleFile | undefined {
  return SAMPLE_FILES.find((sample) => sample.id === id);
}

/** The sample for a format, used to give a landing-page visitor something to see. */
export function getSampleForFormat(format: FileFormat): SampleFile | undefined {
  return SAMPLE_FILES.find((sample) => sample.format === format);
}
