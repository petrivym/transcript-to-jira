declare module 'mammoth' {
  export interface MammothInput {
    readonly buffer: Buffer
  }

  export interface MammothMessage {
    readonly type: 'warning' | 'error'
    readonly message: string
  }

  export interface MammothResult {
    readonly value: string
    readonly messages: readonly MammothMessage[]
  }

  export function extractRawText(input: MammothInput): Promise<MammothResult>
}
