import type { GenerationKind, Project } from "@/lib/types";

export type AiConfiguration = {
  textBaseUrl: string;
  textApiKey: string;
  textModel: string;
  imageBaseUrl: string;
  imageApiKey: string;
  imageModel: string;
};

export class AiServiceError extends Error {
  constructor(
    message: string,
    readonly statusCode = 502,
  ) {
    super(message);
    this.name = "AiServiceError";
  }
}

export function getAiConfiguration(): AiConfiguration {
  const textBaseUrl = process.env.AI_BASE_URL?.trim().replace(/\/+$/, "") ?? "";
  const imageBaseUrl = process.env.AI_IMAGE_BASE_URL?.trim().replace(/\/+$/, "") ?? "";
  return {
    textBaseUrl,
    textApiKey: process.env.AI_API_KEY?.trim() ?? "",
    textModel: process.env.AI_TEXT_MODEL?.trim() ?? "",
    imageBaseUrl,
    imageApiKey: process.env.AI_IMAGE_API_KEY?.trim() ?? "",
    imageModel: process.env.AI_IMAGE_MODEL?.trim() ?? "",
  };
}

export function getAiAvailability() {
  const config = getAiConfiguration();
  const textReady = Boolean(config.textBaseUrl && config.textApiKey && config.textModel);
  const imageReady = Boolean(config.imageBaseUrl && config.imageApiKey && config.imageModel);
  return {
    textReady,
    imageReady,
    textModel: textReady ? config.textModel : null,
    imageModel: imageReady ? config.imageModel : null,
  };
}

function usesDeepSeekApi(baseUrl: string): boolean {
  try {
    return new URL(baseUrl).hostname.toLowerCase() === "api.deepseek.com";
  } catch {
    return false;
  }
}

function getGenerationPrompt(kind: Exclude<GenerationKind, "image">, project: Project): string {
  const context = [
    `项目名称：${project.title}`,
    `题材：${project.genre}`,
    `故事设定：${project.premise || "尚未填写"}`,
    `视觉风格：${project.visualStyle || "尚未指定"}`,
    project.outline ? `已有大纲：\n${project.outline}` : "",
    project.characters ? `已有角色设定：\n${project.characters}` : "",
    project.script ? `已有剧本：\n${project.script}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const tasks: Record<Exclude<GenerationKind, "image">, string> = {
    outline:
      "为这部漫剧创作一个有清晰冲突、角色目标和阶段性悬念的大纲。先给一句话梗概，再给主要角色、世界规则和 8 集的分集概要。请用简体中文，结构清晰、具体可执行，不要声称内容已被用户确认。",
    characters:
      "根据项目设定设计 3 到 5 名主要角色。每位角色写明姓名、身份、外形特征、性格、目标、与主角的关系，以及用于保持漫画形象一致的视觉关键词。请用简体中文和清晰标题。",
    script:
      "撰写第 1 集的漫剧剧本草稿，包含集名、开场钩子、场景说明、镜头动作和对白，并以悬念收尾。按可供后续拆分分镜的格式输出，控制在适合短篇漫剧的长度。请用简体中文。",
    storyboard:
      "把现有剧本拆成 8 个连续分镜。每格写出镜头号、景别/构图、角色动作与表情、对白/旁白，以及单独一行的画面生成提示词。确保角色外观与场景连续。请用简体中文。",
  };

  return `${tasks[kind]}\n\n${context}`;
}

async function postJson(
  url: string,
  apiKey: string,
  body: Record<string, unknown>,
  timeoutMs: number,
): Promise<Record<string, unknown>> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new AiServiceError("AI 服务请求超时，请稍后重试。", 504);
    }
    throw new AiServiceError("无法连接 AI 服务，请检查服务地址和网络。", 502);
  }

  const rawBody = await response.text();
  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    throw new AiServiceError("AI 服务返回了无法识别的响应。", 502);
  }

  if (!response.ok) {
    const errorValue = payload.error;
    const detail =
      typeof errorValue === "object" && errorValue !== null && "message" in errorValue
        ? String(errorValue.message)
        : "";
    throw new AiServiceError(
      detail
        ? `AI 服务请求失败（${response.status}）：${detail.slice(0, 240)}`
        : `AI 服务请求失败（${response.status}），请检查模型和 API 配置。`,
      502,
    );
  }
  return payload;
}

export async function generateText(
  kind: Exclude<GenerationKind, "image">,
  project: Project,
): Promise<{ text: string; model: string }> {
  const config = getAiConfiguration();
  if (!config.textBaseUrl || !config.textApiKey || !config.textModel) {
    throw new AiServiceError(
      "文本生成尚未配置。请在 web/.env.local 设置 AI_BASE_URL、AI_API_KEY 和 AI_TEXT_MODEL 后重启服务。",
      503,
    );
  }

  const payload = await postJson(
    `${config.textBaseUrl}/chat/completions`,
    config.textApiKey,
    {
      model: config.textModel,
      ...(usesDeepSeekApi(config.textBaseUrl) ? { thinking: { type: "disabled" } } : {}),
      messages: [
        {
          role: "system",
          content:
            "你是专业的漫剧编剧与分镜师。只根据用户给出的项目资料创作，不编造已完成的生成或审核状态。输出适合直接编辑的简体中文内容。",
        },
        { role: "user", content: getGenerationPrompt(kind, project) },
      ],
      max_tokens: 4000,
    },
    120_000,
  );

  const choices = payload.choices;
  const choice = Array.isArray(choices) ? choices[0] : undefined;
  const message =
    typeof choice === "object" && choice !== null && "message" in choice
      ? choice.message
      : undefined;
  const content =
    typeof message === "object" && message !== null && "content" in message
      ? message.content
      : undefined;
  if (typeof content !== "string" || !content.trim()) {
    const finishReason =
      typeof choice === "object" && choice !== null && "finish_reason" in choice
        && typeof choice.finish_reason === "string"
        ? choice.finish_reason
        : "未提供";
    const detail = finishReason === "length"
      ? "模型输出触及长度上限，请缩短输入或提高输出上限后重试。"
      : finishReason === "content_filter"
        ? "模型因内容过滤而结束生成，请调整输入后重试。"
        : "请检查模型是否支持 Chat Completions 接口。";
    throw new AiServiceError(
      `AI 服务没有返回可用的文本内容（结束原因：${finishReason}）。${detail}`,
      502,
    );
  }
  return { text: content.trim(), model: config.textModel };
}

export async function generateImage(
  project: Project,
  prompt: string,
): Promise<{ model: string; image: { base64?: string; mimeType?: string; externalUrl?: string } }> {
  const config = getAiConfiguration();
  if (!config.imageBaseUrl || !config.imageApiKey || !config.imageModel) {
    throw new AiServiceError(
      "豆包图片生成尚未配置。请在 web/.env.local 设置 AI_IMAGE_BASE_URL、AI_IMAGE_API_KEY 和 AI_IMAGE_MODEL 后重启服务。",
      503,
    );
  }

  const payload = await postJson(
    `${config.imageBaseUrl}/images/generations`,
    config.imageApiKey,
    {
      model: config.imageModel,
      prompt: `${prompt}\n\n项目视觉设定：${project.visualStyle || "漫画分镜插画"}。`,
      size: "2K",
      response_format: "url",
    },
    180_000,
  );

  const data = payload.data;
  const image = Array.isArray(data) && data.length > 0 ? data[0] : null;
  if (!image || typeof image !== "object") {
    throw new AiServiceError("图片模型没有返回图片结果。", 502);
  }
  const imageData = image as { b64_json?: unknown; url?: unknown; revised_prompt?: unknown };
  if (typeof imageData.b64_json === "string" && imageData.b64_json.length > 0) {
    if (imageData.b64_json.length > 30_000_000) {
      throw new AiServiceError("生成图片过大，暂不支持保存。", 502);
    }
    return {
      model: config.imageModel,
      image: { base64: imageData.b64_json, mimeType: "image/png" },
    };
  }
  if (typeof imageData.url === "string" && imageData.url.startsWith("https://")) {
    return {
      model: config.imageModel,
      image: { externalUrl: imageData.url },
    };
  }
  throw new AiServiceError("图片模型结果不包含可用的图片数据或 HTTPS 地址。", 502);
}

export function generationModel(kind: GenerationKind): string {
  const config = getAiConfiguration();
  return kind === "image" ? config.imageModel : config.textModel;
}

export { getGenerationPrompt };
