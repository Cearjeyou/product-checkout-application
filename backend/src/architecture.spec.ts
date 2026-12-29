import { readdirSync, readFileSync } from 'node:fs';
import { join, posix, sep } from 'node:path';
import ts from 'typescript';

type Layer = 'domain' | 'application';

interface SourceFile {
  path: string;
  source: string;
}

interface Location {
  owner: string;
  layer: Layer;
}

const ALLOWED_LAYERS: Record<Layer, Layer[]> = {
  domain: ['domain'],
  application: ['domain', 'application'],
};

const SHARED_OWNER = 'shared';

function isLayer(segment: string): segment is Layer {
  return segment === 'domain' || segment === 'application';
}

function locate(path: string): Location | undefined {
  const segments = path.split('/');
  const index = segments.findIndex(isLayer);

  if (index === -1) {
    return undefined;
  }

  return {
    owner: segments.slice(0, index).join('/'),
    layer: segments[index] as Layer,
  };
}

function isAllowed(file: SourceFile, origin: Location, specifier: string) {
  if (!specifier.startsWith('.')) {
    return false;
  }

  const target = locate(posix.join(posix.dirname(file.path), specifier));

  if (!target) {
    return false;
  }

  const isReachable =
    target.owner === origin.owner || target.owner === SHARED_OWNER;

  return isReachable && ALLOWED_LAYERS[origin.layer].includes(target.layer);
}

function findViolations(files: SourceFile[]): string[] {
  return files.flatMap((file) => {
    const origin = locate(file.path);

    if (!origin || file.path.endsWith('.spec.ts')) {
      return [];
    }

    return ts
      .preProcessFile(file.source, true, true)
      .importedFiles.filter(
        ({ fileName }) => !isAllowed(file, origin, fileName),
      )
      .map(({ fileName }) => `${file.path} imports ${fileName}`);
  });
}

function hasTryStatement(source: string): boolean {
  const visit = (node: ts.Node): boolean =>
    ts.isTryStatement(node) || (ts.forEachChild(node, visit) ?? false);

  return visit(
    ts.createSourceFile('source.ts', source, ts.ScriptTarget.Latest),
  );
}

function findControllersWithTry(files: SourceFile[]): string[] {
  return files
    .filter(
      (file) =>
        file.path.endsWith('.controller.ts') && hasTryStatement(file.source),
    )
    .map((file) => `${file.path} uses try/catch`);
}

function readSourceFiles(): SourceFile[] {
  return readdirSync(__dirname, { recursive: true, encoding: 'utf8' })
    .map((entry) => entry.split(sep).join('/'))
    .filter((path) => path.endsWith('.ts'))
    .map((path) => ({
      path,
      source: readFileSync(join(__dirname, path), 'utf8'),
    }));
}

describe('architecture', () => {
  describe('domain', () => {
    it('can import domain files of its own module', () => {
      const violations = findViolations([
        {
          path: 'modules/orders/domain/order.ts',
          source: "import { Money } from './money';",
        },
      ]);

      expect(violations).toEqual([]);
    });

    it('can import domain files of shared', () => {
      const violations = findViolations([
        {
          path: 'modules/orders/domain/order.ts',
          source: "import { Result } from '../../../shared/domain/result';",
        },
      ]);

      expect(violations).toEqual([]);
    });

    it('cannot import the framework', () => {
      const violations = findViolations([
        {
          path: 'modules/orders/domain/order.ts',
          source: "import { Injectable } from '@nestjs/common';",
        },
      ]);

      expect(violations).toEqual([
        'modules/orders/domain/order.ts imports @nestjs/common',
      ]);
    });

    it('cannot import types from a package', () => {
      const violations = findViolations([
        {
          path: 'modules/orders/domain/order.ts',
          source: "import type { Repository } from 'typeorm';",
        },
      ]);

      expect(violations).toEqual([
        'modules/orders/domain/order.ts imports typeorm',
      ]);
    });

    it('cannot load a package with require or a dynamic import', () => {
      const violations = findViolations([
        {
          path: 'modules/orders/domain/order.ts',
          source: "const pg = require('pg'); const orm = import('typeorm');",
        },
      ]);

      expect(violations).toEqual([
        'modules/orders/domain/order.ts imports pg',
        'modules/orders/domain/order.ts imports typeorm',
      ]);
    });

    it('cannot import the application layer', () => {
      const violations = findViolations([
        {
          path: 'modules/orders/domain/order.ts',
          source:
            "import { OrderRepository } from '../application/ports/order.repository';",
        },
      ]);

      expect(violations).toEqual([
        'modules/orders/domain/order.ts imports ../application/ports/order.repository',
      ]);
    });

    it('cannot import the domain of another module', () => {
      const violations = findViolations([
        {
          path: 'modules/orders/domain/order.ts',
          source: "import { Product } from '../../products/domain/product';",
        },
      ]);

      expect(violations).toEqual([
        'modules/orders/domain/order.ts imports ../../products/domain/product',
      ]);
    });
  });

  describe('application', () => {
    it('can import the domain and the application layer of its own module', () => {
      const violations = findViolations([
        {
          path: 'modules/orders/application/use-cases/create-order.use-case.ts',
          source: [
            "import { Order } from '../../domain/order';",
            "import { OrderRepository } from '../ports/order.repository';",
          ].join('\n'),
        },
      ]);

      expect(violations).toEqual([]);
    });

    it('can import the domain and the application layer of shared', () => {
      const violations = findViolations([
        {
          path: 'modules/orders/application/use-cases/create-order.use-case.ts',
          source: [
            "import { Result } from '../../../../shared/domain/result';",
            "import { UseCase } from '../../../../shared/application/use-case';",
          ].join('\n'),
        },
      ]);

      expect(violations).toEqual([]);
    });

    it('cannot import the framework', () => {
      const violations = findViolations([
        {
          path: 'modules/orders/application/use-cases/create-order.use-case.ts',
          source: "import { Injectable } from '@nestjs/common';",
        },
      ]);

      expect(violations).toEqual([
        'modules/orders/application/use-cases/create-order.use-case.ts imports @nestjs/common',
      ]);
    });

    it('cannot import the infrastructure layer', () => {
      const violations = findViolations([
        {
          path: 'modules/orders/application/use-cases/create-order.use-case.ts',
          source:
            "import { OrdersController } from '../../infrastructure/http/orders.controller';",
        },
      ]);

      expect(violations).toEqual([
        'modules/orders/application/use-cases/create-order.use-case.ts imports ../../infrastructure/http/orders.controller',
      ]);
    });
  });

  describe('files outside the rules', () => {
    it('lets the infrastructure layer import anything', () => {
      const violations = findViolations([
        {
          path: 'modules/orders/infrastructure/http/orders.controller.ts',
          source: [
            "import { Controller } from '@nestjs/common';",
            "import { CreateOrderUseCase } from '../../application/use-cases/create-order.use-case';",
          ].join('\n'),
        },
      ]);

      expect(violations).toEqual([]);
    });

    it('does not check test files', () => {
      const violations = findViolations([
        {
          path: 'modules/orders/domain/order.spec.ts',
          source: "import { Test } from '@nestjs/testing';",
        },
      ]);

      expect(violations).toEqual([]);
    });
  });

  describe('controllers', () => {
    it('cannot handle errors with try/catch', () => {
      const violations = findControllersWithTry([
        {
          path: 'modules/orders/infrastructure/http/orders.controller.ts',
          source: [
            'async function create() {',
            '  try {',
            '    return await createOrder.execute();',
            '  } catch (error) {',
            '    throw new ConflictException();',
            '  }',
            '}',
          ].join('\n'),
        },
      ]);

      expect(violations).toEqual([
        'modules/orders/infrastructure/http/orders.controller.ts uses try/catch',
      ]);
    });

    it('can take the value of a result without try/catch', () => {
      const violations = findControllersWithTry([
        {
          path: 'modules/orders/infrastructure/http/orders.controller.ts',
          source: [
            'async function create() {',
            "  const retry = 'try again';",
            '  return valueOrThrow(await createOrder.execute(retry));',
            '}',
          ].join('\n'),
        },
      ]);

      expect(violations).toEqual([]);
    });

    it('lets other files use try/catch', () => {
      const violations = findControllersWithTry([
        {
          path: 'modules/payments/infrastructure/gateway/payment-gateway.adapter.ts',
          source: 'try { send(); } catch (error) { report(error); }',
        },
        {
          path: 'modules/orders/infrastructure/http/orders.controller.spec.ts',
          source: 'try { send(); } catch (error) { report(error); }',
        },
      ]);

      expect(violations).toEqual([]);
    });
  });

  describe('source code', () => {
    it('keeps the domain and application layers free of the framework and the database', () => {
      expect(findViolations(readSourceFiles())).toEqual([]);
    });

    it('keeps controllers free of try/catch', () => {
      expect(findControllersWithTry(readSourceFiles())).toEqual([]);
    });
  });
});
