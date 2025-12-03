export interface Message {
    id: string;
    role: "user" | "assistant";
    content: string;
    chatText: string;
    hasImage: boolean;
    hasFile: boolean;
    createdAt: string;
}
export interface Equation {
    id: string;
    number: number;
    latex: string;
    label?: string | null;
    sourceMsg?: string;
}
export interface Variable {
    id: string;
    symbol: string;
    name: string;
    expression: string;
}
export interface Session {
    id: string;
    title: string;
    updatedAt: string;
    messages?: Message[];
    equations?: Equation[];
    variables?: Variable[];
}
export interface Attachment {
    type: "image" | "file";
    data?: string;
    mimeType?: string;
    name: string;
    openaiFileId?: string;
    fileId?: string;
}
export interface VariableStore {
    [symbol: string]: {
        name: string;
        expression: string;
    };
}
export interface ChatMessage {
    role: "user" | "assistant" | "system";
    content: string | ContentPart[];
}
export type ContentPart = {
    type: "input_text";
    text: string;
} | {
    type: "input_image";
    image_url: string;
} | {
    type: "input_file";
    file_id: string;
};
export interface ToolCall {
    type: "tool_call";
    name: string;
    arguments: string;
}
export interface StreamEvent {
    type: "delta" | "complete" | "error";
    content?: string;
    chatText?: string;
    equations?: Equation[];
    variables?: Variable[];
    message?: string;
    newTitle?: string;
}
export interface ExtractedEquation {
    number: number;
    latex: string;
    label?: string;
}
export interface ExtractionResult {
    chatText: string;
    equations: ExtractedEquation[];
}
export interface ExtractedVariable {
    symbol: string;
    name: string;
    expression: string;
}
export interface SessionResponse extends Session {
    messages: Message[];
    equations: Equation[];
    variables: Variable[];
    files: SessionFile[];
}
export interface SessionFile {
    id: string;
    file: {
        id: string;
        filename: string;
        openaiFileId: string;
    };
}
export interface UploadResponse {
    success: boolean;
    fileId: string;
    openaiFileId: string;
    filename: string;
}
//# sourceMappingURL=index.d.ts.map