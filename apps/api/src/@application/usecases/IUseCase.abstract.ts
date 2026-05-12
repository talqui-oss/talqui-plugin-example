export abstract class IUseCaseCommand<INPUT, OUTPUT> {
  abstract execute(...args: INPUT[]): OUTPUT;
}
