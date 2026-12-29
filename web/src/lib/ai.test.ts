import { afterEach, describe, expect, it, vi } from "vitest";
import { generateImage, generateText, getAiAvailability } from "./ai";
import type { Project } from "./types";

const project: Project = {
  id: "project-id",
  title: "测试漫剧",
  genre: "奇幻",
  premise: "一封信改变了小镇。",
  visualStyle: "水彩",
  outline: "",
  characters: "",
  script: "",
  storyboard: "",
  coverImage: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function configureAi(baseUrl: string) {
  vi.stubEnv("AI_BASE_URL", baseUrl);
  vi.stubEnv("AI_API_KEY", "test-key");
  vi.stubEnv("AI_TEXT_MODEL", "test-model");
}

function configureImage(baseUrl: string) {
  vi.stubEnv("AI_IMAGE_BASE_URL", baseUrl);
  vi.stubEnv("AI_IMAGE_API_KEY", "ark-test-key");
  vi.stubEnv("AI_IMAGE_MODEL", "ep-test-image-model");
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("text generation", () => {
  it("disables DeepSeek thinking mode to preserve the output budget for text", async () => {
    configureAi("https://api.deepseek.com");
    let requestBody: Record<string, unknown> | undefined;
    vi.stubGlobal(
      "fetch",
      async (_input: RequestInfo | URL, init?: RequestInit) => {
        requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return Response.json({
          choices: [{ message: { content: "剧本内容" }, finish_reason: "stop" }],
        });
      },
    );

    await expect(generateText("script", project)).resolves.toMatchObject({ text: "剧本内容" });
    expect(requestBody?.thinking).toEqual({ type: "disabled" });
  });

  it("does not add DeepSeek-specific options for other compatible APIs", async () => {
    configureAi("https://api.example.test/v1");
    let requestBody: Record<string, unknown> | undefined;
    vi.stubGlobal(
      "fetch",
      async (_input: RequestInfo | URL, init?: RequestInit) => {
        requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return Response.json({
          choices: [{ message: { content: "大纲内容" }, finish_reason: "stop" }],
        });
      },
    );

    await generateText("outline", project);
    expect(requestBody).not.toHaveProperty("thinking");
  });

  it("reports when a provider exhausts the output limit without text", async () => {
    configureAi("https://api.deepseek.com");
    vi.stubGlobal(
      "fetch",
      async () =>
        Response.json({
          choices: [{ message: { content: "" }, finish_reason: "length" }],
        }),
    );

    await expect(generateText("script", project)).rejects.toThrow(
      "模型输出触及长度上限",
    );
  });
});

describe("image generation", () => {
  it("uses the separate Ark image endpoint and returns its HTTPS image URL", async () => {
    configureAi("https://api.deepseek.com");
    configureImage("https://ark.cn-beijing.volces.com/api/v3/");
    let requestUrl = "";
    let requestInit: RequestInit | undefined;
    vi.stubGlobal(
      "fetch",
      async (input: RequestInfo | URL, init?: RequestInit) => {
        requestUrl = String(input);
        requestInit = init;
        return Response.json({
          model: "ep-test-image-model",
          data: [{ url: "https://images.example.test/result.png" }],
        });
      },
    );

    await expect(generateImage(project, "夜色中的旧邮局")).resolves.toMatchObject({
      model: "ep-test-image-model",
      image: { externalUrl: "https://images.example.test/result.png" },
    });
    expect(requestUrl).toBe("https://ark.cn-beijing.volces.com/api/v3/images/generations");
    expect(new Headers(requestInit?.headers).get("Authorization")).toBe("Bearer ark-test-key");
    expect(JSON.parse(String(requestInit?.body))).toMatchObject({
      model: "ep-test-image-model",
      size: "2K",
      response_format: "url",
    });
  });

  it("does not mark image generation ready without its own provider key", () => {
    configureImage("https://ark.cn-beijing.volces.com/api/v3");
    vi.stubEnv("AI_IMAGE_API_KEY", "");

    expect(getAiAvailability().imageReady).toBe(false);
  });
});
