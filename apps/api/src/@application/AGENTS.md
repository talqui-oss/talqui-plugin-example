# API Application Layer - Guidelines

This folder (`src/@application`) contains the **Domain and Business Logic** of the Talqui Plugin API.

> **Context**: The Application Layer holds Entities, Use Cases, and abstract Services. It knows **nothing** about Express, HTTP requests, MCP Tools, or external API details. It communicates via abstract interfaces.

## Folder Structure

```
src/@application/
├── entities/                       # Domain entities with factory methods
│   ├── @types/
│   │   └── Entity.types.ts         # Internal domain interfaces
│   └── Entity.entity.ts            # Factory methods mapping external -> internal
├── errors/                         # Domain-specific error definitions
│   ├── base.ts                     # AccessError / ValidationError / InfrastructureError
│   └── errors.ts                   # Concrete domain errors
├── services/                       # Abstract services and their implementations
│   ├── module-name/
│   │   ├── @types/
│   │   ├── Service.abstract.ts     # The contract Use Cases talk to
│   │   ├── Service.InMemory.ts     # In-memory demo implementation
│   │   ├── Service.factory.ts      # Picks the right implementation
│   │   └── index.ts                # Barrel export
└── usecases/                       # Business logic coordinating entities & services
    ├── module-name/
    │   ├── @types/
    │   └── Action.usecase.ts
```

## Internal Representation Principle

**We never expose 3rd-party object definitions to our consumers.** Every external data structure from an adapter must be mapped to an **internal domain representation** before it leaves the service layer.

Why:
- Single contract for all consumers (MCP, HTTP, Widget)
- Provider independence
- Full control over our API surface

**Entities** define these internal interfaces (e.g., `IFlavor`) and provide a `from()` factory:
```typescript
export class Flavor implements IFlavor {
  static from(data: IFlavor): IFlavor { ... }
}
```
Add provider-specific factories (e.g. `fromGelato`, `fromCreamCo`) the same way when you wire a real adapter.

## The Agnostic Service Pattern (Core Concept)

A single plugin API can work with multiple external APIs (providers) through a unified interface.

1. **Abstract Service**: E.g., `IIceCreamStockService` defines the contract.
2. **Implementations**: E.g., `InMemoryIceCreamStockService` implements the interface against an adapter.
3. **Factory**: Reads an env var of your own (never `PLUGIN_URN`, which is the identity Talqui assigns at registration) or the connection settings and creates the correct service instance.

The boilerplate ships only with the `InMemory` provider so it runs out of the box — replace it with your own.

## Use Cases

- Implement `IUseCaseCommand<INPUT, OUTPUT>`.
- Receive an **abstract** service (e.g., `IIceCreamStockService`) in the constructor — never a concrete implementation or adapter.
- Throw specific domain error classes from `src/@application/errors/errors.ts`.

## Type Separation Rule

**Never export type definitions from files that contain execution logic.**
All `interface`, `type`, and `export type` definitions must live in a `@types/` folder at the same directory level where they are used.

## Adding a New Provider

1. Create the adapter in `@infra/adapters/`.
2. Add `static from<ProviderName>` factory methods to the affected entities.
3. Create the service implementation under `@application/services`.
4. Add a case to the factory class.
