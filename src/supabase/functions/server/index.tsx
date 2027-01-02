import { Hono } from "npm:hono@4";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import * as kv from "./kv_store.tsx";
import { mergeRecords, sanitizeRecords } from "./driver_license_records.ts";
import { KOREAN_CITY_SOURCES, CITY_NAMES, parseKoreanList, koreanArticleText, mergeKoreanLists } from "./korean_city_news.ts";
import { S3Client, PutObjectCommand, DeleteObjectCommand } from "npm:@aws-sdk/client-s3@3";
import { getSignedUrl } from "npm:@aws-sdk/s3-request-presigner@3";
import OpenAI from "npm:openai";
import { createClient } from "jsr:@supabase/supabase-js@2.49.8";

const app = new Hono();

// S3 클라이언트 초기화
const s3Client = new S3Client({
  region: Deno.env.get("AWS_REGION") || "ap-northeast-2",
  credentials: {
    accessKeyId: Deno.env.get("AWS_ACCESS_KEY_ID") || "",
    secretAccessKey: Deno.env.get("AWS_SECRET_ACCESS_KEY") || "",
  },
});

const S3_BUCKET = Deno.env.get("AWS_S3_BUCKET") || "china-up-storage";

// Logger
app.use('*', logger(console.log));

// CORS configuration
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization", "x-admin-password"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
    credentials: true,
  }),
);

// Health check endpoint
app.get("/make-server-c6687586/health", (c) => {
  return c.json({ 
    status: "ok",
    timestamp: new Date().toISOString(),
    service: "Korea Up Portal"
  });
});

// Test endpoint
app.get("/make-server-c6687586/test", (c) => {
  return c.json({ 
    message: "Server is working!",
    endpoints: [
      "/make-server-c6687586/health",
      "/make-server-c6687586/test"
    ]
  });
});

// ===== 댓글 API =====

// 댓글 목록 조회 (특정 페이지/아이템)
app.get("/make-server-c6687586/comments/:pageType/:itemId", async (c) => {
  try {
    const pageType = c.req.param("pageType"); // 'market', 'community', 'driver-license' 등
    const itemId = c.req.param("itemId");
    const key = `comments:${pageType}:${itemId}`;
    
    const comments = await kv.get(key) || [];
    
    return c.json({ 
      success: true,
      comments: comments,
      count: comments.length 
    });
  } catch (error) {
    console.error(`Error fetching comments: ${error.message}`);
    return c.json({ 
      success: false,
      error: error.message 
    }, 500);
  }
});

// 댓글 작성 (회원만 가능)
app.post("/make-server-c6687586/comments/:pageType/:itemId", async (c) => {
  try {
    const pageType = c.req.param("pageType");
    const itemId = c.req.param("itemId");
    const body = await c.req.json();
    
    const { content, author, userId } = body;
    
    // 회원 확인 (간단한 체크)
    if (!userId || !author) {
      return c.json({ 
        success: false,
        error: "로그인이 필요합니다." 
      }, 401);
    }
    
    const key = `comments:${pageType}:${itemId}`;
    const comments = await kv.get(key) || [];
    
    const newComment = {
      id: Date.now().toString(),
      author,
      userId,
      content,
      date: new Date().toISOString(),
      likes: 0,
      replies: [],
      createdAt: Date.now()
    };
    
    comments.push(newComment);
    await kv.set(key, comments);
    
    return c.json({ 
      success: true,
      comment: newComment 
    });
  } catch (error) {
    console.error(`Error creating comment: ${error.message}`);
    return c.json({ 
      success: false,
      error: error.message 
    }, 500);
  }
});

// 대댓글 작성
app.post("/make-server-c6687586/comments/:pageType/:itemId/:commentId/reply", async (c) => {
  try {
    const pageType = c.req.param("pageType");
    const itemId = c.req.param("itemId");
    const commentId = c.req.param("commentId");
    const body = await c.req.json();
    
    const { content, author, userId } = body;
    
    if (!userId || !author) {
      return c.json({ 
        success: false,
        error: "로그인이 필요합니다." 
      }, 401);
    }
    
    const key = `comments:${pageType}:${itemId}`;
    const comments = await kv.get(key) || [];
    
    const newReply = {
      id: Date.now().toString(),
      author,
      userId,
      content,
      date: new Date().toISOString(),
      likes: 0,
      createdAt: Date.now()
    };
    
    const updatedComments = comments.map((comment: any) => {
      if (comment.id === commentId) {
        return {
          ...comment,
          replies: [...(comment.replies || []), newReply]
        };
      }
      return comment;
    });
    
    await kv.set(key, updatedComments);
    
    return c.json({ 
      success: true,
      reply: newReply 
    });
  } catch (error) {
    console.error(`Error creating reply: ${error.message}`);
    return c.json({ 
      success: false,
      error: error.message 
    }, 500);
  }
});

// 대댓글 삭제
app.delete("/make-server-c6687586/comments/:pageType/:itemId/:commentId/reply/:replyId", async (c) => {
  try {
    const pageType = c.req.param("pageType");
    const itemId = c.req.param("itemId");
    const commentId = c.req.param("commentId");
    const replyId = c.req.param("replyId");
    
    const key = `comments:${pageType}:${itemId}`;
    const comments = await kv.get(key) || [];
    
    const updatedComments = comments.map((comment: any) => {
      if (comment.id === commentId) {
        return {
          ...comment,
          replies: (comment.replies || []).filter((reply: any) => reply.id !== replyId)
        };
      }
      return comment;
    });
    
    await kv.set(key, updatedComments);
    
    return c.json({ 
      success: true,
      message: "답글이 삭제되었습니다." 
    });
  } catch (error) {
    console.error(`Error deleting reply: ${error.message}`);
    return c.json({ 
      success: false,
      error: error.message 
    }, 500);
  }
});

// 대댓글 좋아요
app.post("/make-server-c6687586/comments/:pageType/:itemId/:commentId/reply/:replyId/like", async (c) => {
  try {
    const pageType = c.req.param("pageType");
    const itemId = c.req.param("itemId");
    const commentId = c.req.param("commentId");
    const replyId = c.req.param("replyId");
    
    const key = `comments:${pageType}:${itemId}`;
    const comments = await kv.get(key) || [];
    
    const updatedComments = comments.map((comment: any) => {
      if (comment.id === commentId) {
        return {
          ...comment,
          replies: (comment.replies || []).map((reply: any) => {
            if (reply.id === replyId) {
              return { ...reply, likes: (reply.likes || 0) + 1 };
            }
            return reply;
          })
        };
      }
      return comment;
    });
    
    await kv.set(key, updatedComments);
    
    return c.json({ 
      success: true,
      message: "좋아요가 반영되었습니다." 
    });
  } catch (error) {
    console.error(`Error liking reply: ${error.message}`);
    return c.json({ 
      success: false,
      error: error.message 
    }, 500);
  }
});

// 댓글 삭제 (운영자 전용 - CMS에서 사용)
app.delete("/make-server-c6687586/comments/:pageType/:itemId/:commentId", async (c) => {
  try {
    const pageType = c.req.param("pageType");
    const itemId = c.req.param("itemId");
    const commentId = c.req.param("commentId");
    
    const key = `comments:${pageType}:${itemId}`;
    const comments = await kv.get(key) || [];
    
    const filteredComments = comments.filter((comment: any) => comment.id !== commentId);
    await kv.set(key, filteredComments);
    
    return c.json({ 
      success: true,
      message: "댓글이 삭제되었습니다." 
    });
  } catch (error) {
    console.error(`Error deleting comment: ${error.message}`);
    return c.json({ 
      success: false,
      error: error.message 
    }, 500);
  }
});

// 모든 댓글 조회 (CMS 관리용)
app.get("/make-server-c6687586/comments/all", async (c) => {
  try {
    const allComments = await kv.getByPrefix("comments:");
    
    const formattedComments = allComments.map((item: any) => {
      const [_, pageType, itemId] = item.key.split(":");
      return {
        key: item.key,
        pageType,
        itemId,
        comments: item.value,
        count: item.value.length
      };
    });
    
    return c.json({ 
      success: true,
      data: formattedComments,
      total: formattedComments.length
    });
  } catch (error) {
    console.error(`Error fetching all comments: ${error.message}`);
    return c.json({ 
      success: false,
      error: error.message 
    }, 500);
  }
});

// 댓글 좋아요
app.post("/make-server-c6687586/comments/:pageType/:itemId/:commentId/like", async (c) => {
  try {
    const pageType = c.req.param("pageType");
    const itemId = c.req.param("itemId");
    const commentId = c.req.param("commentId");
    
    const key = `comments:${pageType}:${itemId}`;
    const comments = await kv.get(key) || [];
    
    const updatedComments = comments.map((comment: any) => {
      if (comment.id === commentId) {
        return { ...comment, likes: (comment.likes || 0) + 1 };
      }
      return comment;
    });
    
    await kv.set(key, updatedComments);
    
    return c.json({ 
      success: true,
      message: "좋아요가 반영되었습니다." 
    });
  } catch (error) {
    console.error(`Error liking comment: ${error.message}`);
    return c.json({ 
      success: false,
      error: error.message 
    }, 500);
  }
});

// ===== S3 파일 업로드 API =====

// Presigned URL 생성 (클라이언트가 직접 S3에 업로드하도록)
app.post("/make-server-c6687586/s3/presigned-url", async (c) => {
  try {
    const body = await c.req.json();
    const { filename, contentType } = body;
    
    if (!filename) {
      return c.json({ 
        success: false,
        error: "파일명이 필요합니다." 
      }, 400);
    }
    
    const key = `uploads/${filename}`;
    
    const command = new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: key,
      ContentType: contentType || 'application/octet-stream',
    });
    
    // Presigned URL 생성 (15분 유효)
    const presignedUrl = await getSignedUrl(s3Client, command, { expiresIn: 900 });
    
    return c.json({ 
      success: true,
      presignedUrl,
      key,
      bucket: S3_BUCKET
    });
  } catch (error) {
    console.error(`Error generating presigned URL: ${error.message}`);
    return c.json({ 
      success: false,
      error: error.message 
    }, 500);
  }
});

// S3 파일 삭제
app.delete("/make-server-c6687586/s3/delete", async (c) => {
  try {
    const body = await c.req.json();
    const { key } = body;
    
    if (!key) {
      return c.json({ 
        success: false,
        error: "파일 키가 필요합니다." 
      }, 400);
    }
    
    const command = new DeleteObjectCommand({
      Bucket: S3_BUCKET,
      Key: key,
    });
    
    await s3Client.send(command);
    
    return c.json({ 
      success: true,
      message: "파일이 삭제되었습니다." 
    });
  } catch (error) {
    console.error(`Error deleting file from S3: ${error.message}`);
    return c.json({ 
      success: false,
      error: error.message 
    }, 500);
  }
});

// ===== CSM (Content System Management) API =====

// CSM 컨텐츠 조회
app.get("/make-server-c6687586/csm/contents", async (c) => {
  try {
    const key = "csm:contents";
    const contents = await kv.get(key) || [];
    
    return c.json({ 
      success: true,
      contents: contents,
      count: contents.length 
    });
  } catch (error) {
    console.error(`Error fetching CSM contents: ${error.message}`);
    return c.json({ 
      success: false,
      error: error.message 
    }, 500);
  }
});

// CSM 컨텐츠 저장 (전체 덮어쓰기)
app.post("/make-server-c6687586/csm/contents", async (c) => {
  try {
    const body = await c.req.json();
    const { contents } = body;
    
    if (!contents) {
      return c.json({ 
        success: false,
        error: "컨텐츠 데이터가 필요합니다." 
      }, 400);
    }
    
    const key = "csm:contents";
    await kv.set(key, contents);
    
    return c.json({ 
      success: true,
      message: "컨텐츠가 저장되었습니다.",
      count: contents.length
    });
  } catch (error) {
    console.error(`Error saving CSM contents: ${error.message}`);
    return c.json({ 
      success: false,
      error: error.message 
    }, 500);
  }
});

// Error handling
app.onError((err, c) => {
  console.error(`Error: ${err.message}`);
  return c.json({ 
    error: err.message,
    status: 'error'
  }, 500);
});

// 404 handler
app.notFound((c) => {
  return c.json({ 
    error: "Not Found",
    path: c.req.path
  }, 404);
});

// ===== AI API =====

// AI 채팅/답글 생성
app.post("/make-server-c6687586/api/ai-chat", async (c) => {
  try {
    const body = await c.req.json();
    const { message, history, provider = "glm" } = body;
    
    if (!message) {
      return c.json({ 
        success: false,
        error: "메시지 내용이 필요합니다." 
      }, 400);
    }

    if (provider !== "glm" && provider !== "claude") {
      return c.json({ success: false, error: "지원하지 않는 AI 모델입니다." }, 400);
    }
    if (provider === "claude") {
      const reply = await callClaude(body.system || "", body.user || "", body.maxTokens || 2000, history || []);
      return c.json({ success: true, reply });
    }

    const apiKey = Deno.env.get("GLM_API_KEY");
    
    if (!apiKey) {
      return c.json({
        success: false,
        error: "GLM API 키가 설정되지 않았습니다. 관리자에게 문의하세요."
      }, 500);
    }

    const response = await fetch("https://open.bigmodel.cn/api/paas/v4/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "glm-4-flash",
        messages: [
          {
            role: "system",
            content: "당신은 중국에 거주하는 한국인(재중 한인)을 위한 생활 도우미 AI입니다. 비자, 거류증, 생활정보, 병원, 부동산, 교육, 교통 등 중국 생활 전반에 대해 한국어로 친절하고 정확하게 답변해주세요. 답변은 간결하고 실용적으로 해주세요."
          },
          ...(history || []),
          { role: "user", content: message }
        ],
        max_tokens: 2000,
        temperature: 0.7,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error(`GLM API HTTP ${response.status}:`, JSON.stringify(data));
      throw new Error(data?.error?.message || `GLM API error: ${response.status}`);
    }

    const reply = data.choices?.[0]?.message?.content;
    if (!reply) {
      console.error(`GLM API returned no content:`, JSON.stringify(data));
      throw new Error("GLM 응답에 답변 내용이 없습니다.");
    }

    return c.json({ success: true, reply });

  } catch (error) {
     console.error(`AI Error: ${error.message}`);
     return c.json({ success: false, error: "AI 답변 생성 중 오류가 발생했습니다: " + error.message }, 500);
  }
});

// ===== 증권: 시세·뉴스 자동 갱신 =====
// 방문자 요청 시 KV 캐시를 먼저 돌려주고, 오래됐으면 새로 가져온다 (별도 cron 불필요)

// 응답을 보낸 뒤에도 백그라운드 작업이 끝까지 돌도록
function runInBackground(task: Promise<unknown>) {
  const p = task.catch((e) => console.error(`Background task error: ${e.message}`));
  try { (globalThis as any).EdgeRuntime?.waitUntil(p); } catch { /* 로컬 실행 등 */ }
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, ms = 8000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

// --- 1) 지수·주가 (텐센트 증권 공개 시세) ---
// 중국·홍콩 증시만 (type: 지수/종목, market: 표시용 시장, currency: 표시 통화)
const QUOTE_SYMBOLS = [
  { code: "sh000001", name: "상하이종합", type: "index", market: "상하이", currency: "" },
  { code: "sz399001", name: "선전성분", type: "index", market: "선전", currency: "" },
  { code: "sh000300", name: "CSI300", type: "index", market: "상하이·선전", currency: "" },
  { code: "sz399006", name: "창업판", type: "index", market: "선전", currency: "" },
  { code: "hkHSI", name: "항셍지수", type: "index", market: "홍콩", currency: "" },
  { code: "hkHSTECH", name: "항셍테크", type: "index", market: "홍콩", currency: "" },
  { code: "hk00700", name: "텐센트", type: "stock", market: "홍콩", currency: "HK$" },
  { code: "hk09988", name: "알리바바", type: "stock", market: "홍콩", currency: "HK$" },
  { code: "hk01211", name: "BYD", type: "stock", market: "홍콩", currency: "HK$" },
  { code: "hk01810", name: "샤오미", type: "stock", market: "홍콩", currency: "HK$" },
  { code: "hk03690", name: "메이퇀", type: "stock", market: "홍콩", currency: "HK$" },
  { code: "hk09618", name: "징둥닷컴", type: "stock", market: "홍콩", currency: "HK$" },
  { code: "hk09888", name: "바이두", type: "stock", market: "홍콩", currency: "HK$" },
  { code: "sh600519", name: "구이저우마오타이", type: "stock", market: "상하이", currency: "¥" },
  { code: "sz300750", name: "CATL(닝더스다이)", type: "stock", market: "선전", currency: "¥" },
  { code: "sh601318", name: "핑안보험", type: "stock", market: "상하이", currency: "¥" },
];
const QUOTES_KEY = "market:quotes";
const QUOTES_TTL_MS = 5 * 60 * 1000;

// 응답 형식: v_sh000001="1~이름~코드~현재가~전일종가~시가~...";
export function parseTencentQuotes(text: string) {
  const quotes = [];
  for (const { code, name, type, market, currency } of QUOTE_SYMBOLS) {
    const m = text.match(new RegExp(`v_${code}="([^"]*)"`));
    if (!m) continue;
    const f = m[1].split("~");
    const price = parseFloat(f[3]);
    const prevClose = parseFloat(f[4]);
    if (!isFinite(price) || !isFinite(prevClose) || prevClose === 0) continue;
    const change = price - prevClose;
    quotes.push({
      code,
      name,
      type,
      market,
      currency,
      price,
      change,
      percent: (change / prevClose) * 100,
    });
  }
  return quotes;
}

async function refreshQuotes() {
  const url = `https://qt.gtimg.cn/q=${QUOTE_SYMBOLS.map((s) => s.code).join(",")}`;
  const res = await fetchWithTimeout(url, {}, 5000);
  if (!res.ok) throw new Error(`quotes HTTP ${res.status}`);
  const quotes = parseTencentQuotes(await res.text());
  if (quotes.length === 0) throw new Error("quotes: 파싱된 종목 없음");
  const data = { quotes, updatedAt: new Date().toISOString() };
  await kv.set(QUOTES_KEY, data);
  return data;
}

app.get("/make-server-c6687586/market/quotes", async (c) => {
  const cached = await kv.get(QUOTES_KEY).catch(() => null);
  const fresh = cached && Date.now() - new Date(cached.updatedAt).getTime() < QUOTES_TTL_MS;
  if (fresh) return c.json({ success: true, ...cached });
  try {
    return c.json({ success: true, ...(await refreshQuotes()) });
  } catch (error) {
    console.error(`Quotes refresh failed: ${error.message}`);
    // 실패하면 마지막으로 저장된 값을 그대로 사용
    if (cached) return c.json({ success: true, stale: true, ...cached });
    return c.json({ success: false, error: error.message }, 502);
  }
});

// --- 2) 중국 증권 뉴스 → GLM 한국어 요약 ---
// 시나 재경 실시간 뉴스 목록 (여러 개 중 되는 것 사용)
// 시나 목록 중 중국 증시 뉴스가 나오는 곳 (2516·2517은 해외 시장 뉴스가 많아 아래 키워드로 거름)
const NEWS_SOURCES = [
  "https://feed.mix.sina.com.cn/api/roll/get?pageid=186&lid=1746&num=30&page=1", // A주·증권사
  "https://feed.mix.sina.com.cn/api/roll/get?pageid=153&lid=2517&num=30&page=1", // 股市
  "https://feed.mix.sina.com.cn/api/roll/get?pageid=153&lid=2516&num=30&page=1", // 财经
];
const NEWS_KEY = "market:news";
const NEWS_LOCK_KEY = "market:news:lock";
const NEWS_TTL_MS = 60 * 60 * 1000;
const NEWS_LOCK_MS = 10 * 60 * 1000;
const NEWS_MAX_STORED = 40;     // 사이트에 쌓아 두는 AI 기사 수
const NEWS_NEW_PER_RUN = 4;     // 한 번 갱신할 때 새로 쓰는 기사 수 (시간 제한 때문에 적게)
const NEWS_CATEGORIES = ["상하이증시", "홍콩증시", "A주", "중국펀드"];
// 원문 제목에 이런 단어가 있어야 증권 기사 후보로 본다 (해외 시장·무관한 기사 제외)
const CHINA_MARKET_RE = /A股|沪指|上证|深成|深证|创业板|科创|北交所|港股|恒指|恒生|中概|证监会|央行|人民币/;
const GENERIC_MARKET_RE = /券商|基金|板块|涨停|跌停|IPO|股市|股价|市值|证券|上市公司|牛市|熊市/;
const FOREIGN_MARKET_RE = /欧洲|欧股|美股|美国|日本|日股|韩国|德国|英国|法国|印度|纳斯达克|道指|标普/;
export const MARKET_TITLE_RE = {
  test: (title: string) => CHINA_MARKET_RE.test(title) || (GENERIC_MARKET_RE.test(title) && !FOREIGN_MARKET_RE.test(title)),
};
const NEWS_MAX_AGE_MS = 3 * 24 * 3600 * 1000; // 3일 넘은 원문은 쓰지 않음

// 여러 목록을 모두 모아 중복·오래된 원문을 뺀다
async function fetchChineseNews(sources: string[] = NEWS_SOURCES) {
  const all: any[] = [];
  const seen = new Set<string>();
  for (const url of sources) {
    try {
      const res = await fetchWithTimeout(url, { headers: { Referer: "https://finance.sina.com.cn/" } });
      if (!res.ok) continue;
      const json = await res.json();
      for (const d of json?.result?.data || []) {
        if (!d.title || !d.url || seen.has(d.title)) continue;
        const publishedAt = d.ctime ? new Date(Number(d.ctime) * 1000) : new Date();
        if (Date.now() - publishedAt.getTime() > NEWS_MAX_AGE_MS) continue;
        seen.add(d.title);
        all.push({
          title: String(d.title),
          intro: String(d.intro || d.summary || "").slice(0, 300),
          url: String(d.url),
          source: String(d.media_name || "新浪财经"),
          publishedAt: publishedAt.toISOString(),
        });
      }
    } catch (e) {
      console.error(`News source failed (${url}): ${e.message}`);
    }
  }
  if (!all.length) throw new Error("모든 뉴스 소스 실패");
  return all.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

// GLM 호출 - 자동 기사·브리핑은 빠르고 형식을 잘 지키는 glm-4-flash 사용
// (AI 채팅도 동일하게 glm-4-flash 사용). 모델이 없다는 오류면 glm-z1-flash 로 한 번 더 시도.
const GLM_CONTENT_MODEL = Deno.env.get("GLM_CONTENT_MODEL") || "glm-4-flash";
const GLM_FALLBACK_MODEL = "glm-z1-flash";

// GLM 이 민감한 내용이라며 거부한 경우 (해당 원문은 건너뜀)
export class GLMBlockedError extends Error {}
const isBlockedMessage = (msg = "") => /不安全|敏感|1301/.test(msg);

async function callGLM(system: string, user: string, maxTokens = 4000, opts: { json?: boolean } = {}) {
  const apiKey = Deno.env.get("GLM_API_KEY");
  if (!apiKey) throw new Error("GLM_API_KEY 미설정");
  const request = async (model: string) => {
    const res = await fetchWithTimeout("https://open.bigmodel.cn/api/paas/v4/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
        max_tokens: maxTokens,
        temperature: 0.3,
        ...(opts.json && model !== GLM_FALLBACK_MODEL ? { response_format: { type: "json_object" } } : {}),
      }),
    }, 90000);
    const data = await res.json().catch(() => ({}));
    const content = data.choices?.[0]?.message?.content;
    const message = data.error?.message || `GLM API error: ${res.status}`;
    if (!res.ok || !content) {
      if (!res.ok) console.error(`GLM API HTTP ${res.status} (${model}):`, JSON.stringify(data));
      else console.error(`GLM API returned no content (${model}):`, JSON.stringify(data));
      if (isBlockedMessage(message) || data.choices?.[0]?.finish_reason === "sensitive") throw new GLMBlockedError(message);
      const err = new Error(message) as Error & { code?: string };
      err.code = String(data.error?.code || "");
      throw err;
    }
    return content as string;
  };
  try {
    return await request(GLM_CONTENT_MODEL);
  } catch (e: any) {
    // 모델 이름 오류(1211 등)일 때만 예비 모델로
    if (!(e instanceof GLMBlockedError) && (e.code === "1211" || /模型|model/i.test(e.message))) {
      return await request(GLM_FALLBACK_MODEL);
    }
    throw e;
  }
}

// Claude API proxy configured by SINAVIEW_CLAUDE_URL; model name is selected by SINAVIEW_CLAUDE_MODEL.
// Keep credentials in Supabase secrets only; never expose them to the browser.
const CLAUDE_API_URL = Deno.env.get("SINAVIEW_CLAUDE_URL") || "https://apiclaude.cc/v1/chat/completions";
const CLAUDE_MODEL = Deno.env.get("SINAVIEW_CLAUDE_MODEL") || "claude-sonnet-5";

async function callClaude(system: string, user: string, maxTokens = 4000, history: Array<{ role: string; content: string }> = [], model = CLAUDE_MODEL) {
  const apiKey = Deno.env.get("SINAVIEW_CLAUDE_KEY");
  if (!apiKey) throw new Error("SINAVIEW_CLAUDE_KEY 미설정");
  const res = await fetchWithTimeout(CLAUDE_API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": "OBS", "Authorization": `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      messages: [{ role: "system", content: system }, ...history, { role: "user", content: user }],
      max_tokens: maxTokens,
      temperature: 0.3,
      stream: false,
    }),
  }, 90000);
  const text = await res.text();
  if (!res.ok) throw new Error(`Claude 오류 (${res.status}): ${text.slice(0, 200)}`);
  const content = JSON.parse(text).choices?.[0]?.message?.content;
  if (!content) throw new Error(`Claude 응답에 내용 없음: ${text.slice(0, 200)}`);
  return content as string;
}

// 자동화용 AI 호출: GLM 먼저, 오류·검열 거부면 Claude (AI 채팅은 별도로 GLM 사용)
const hasClaude = () => !!Deno.env.get("SINAVIEW_CLAUDE_KEY");

async function viaClaude<T>(reason: string, run: () => Promise<T>): Promise<T> {
  console.warn(`GLM 실패 → Claude 로 재시도: ${reason}`);
  try {
    const result = await run();
    await kv.set("automation:last:claude", { ok: true, reason, at: new Date().toISOString() }).catch(() => {});
    return result;
  } catch (e) {
    await kv.set("automation:last:claude", { ok: false, reason, error: e.message, at: new Date().toISOString() }).catch(() => {});
    throw e;
  }
}

async function callAI(system: string, user: string, maxTokens = 4000, opts: { json?: boolean } = {}) {
  try {
    return await callGLM(system, user, maxTokens, opts);
  } catch (e) {
    if (!hasClaude()) throw e;
    return viaClaude(e.message, () => callClaude(system, user, maxTokens));
  }
}

// JSON 응답: GLM 응답의 형식이 깨져도 Claude 로 다시 시도
async function callAIJson(system: string, user: string, maxTokens = 4000) {
  try {
    return extractJsonObject(await callGLM(system, user, maxTokens, { json: true }));
  } catch (e) {
    if (!hasClaude()) throw e;
    return viaClaude(e.message, async () => extractJsonObject(await callClaude(system, user, maxTokens)));
  }
}

// GLM 응답에서 JSON 배열만 꺼내기 (<think> 등 제거)
export function extractJsonArray(text: string) {
  const cleaned = text.replace(/<think>[\s\S]*?<\/think>/g, "");
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start < 0 || end <= start) throw new Error("GLM 응답에 JSON 배열 없음");
  return JSON.parse(cleaned.slice(start, end + 1));
}

// 응답을 페이지 인코딩대로 읽기 (胶东在线처럼 GB2312·GBK 로 된 중국 지역 사이트는 그냥 읽으면 글자가 깨짐)
async function readHtml(res: Response) {
  const buf = new Uint8Array(await res.arrayBuffer());
  const head = (res.headers.get("content-type") || "") + new TextDecoder("latin1").decode(buf.subarray(0, 2048));
  const cs = (head.match(/charset=["']?([\w-]+)/i)?.[1] || "utf-8").toLowerCase();
  try {
    return new TextDecoder(/^gb/.test(cs) ? "gbk" : cs).decode(buf);
  } catch {
    return new TextDecoder("utf-8").decode(buf);
  }
}

// 원문 페이지에서 본문 문단만 뽑기 (실패하면 빈 문자열 → 목록의 요약문 사용)
async function fetchArticleText(url: string) {
  try {
    const res = await fetchWithTimeout(url, { headers: { Referer: "https://finance.sina.com.cn/" } }, 8000);
    if (!res.ok) return "";
    const html = await readHtml(res);
    const paragraphs = [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((m) => m[1].replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&[a-z]+;/g, "").trim())
      .filter((t) => t.length >= 20 && /[一-鿿]/.test(t));
    return paragraphs.join("\n").slice(0, 3000);
  } catch {
    return "";
  }
}

// 응답에서 첫 번째 JSON 객체만 정확히 꺼내기 (<think>·코드블록·뒤에 붙은 말 무시)
export function extractJsonObject(text: string) {
  const cleaned = text.replace(/<think>[\s\S]*?<\/think>/g, "");
  const start = cleaned.indexOf("{");
  if (start < 0) throw new Error("GLM 응답에 JSON 없음");
  let depth = 0, inString = false, escaped = false;
  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) return JSON.parse(cleaned.slice(start, i + 1));
  }
  throw new Error("GLM 응답의 JSON 이 끝나지 않음");
}

// 괄호 안 한자 병기 "상하이종합지수(上证指数)" 는 지우고 정리
export function stripHanzi(text: string) {
  return text
    .replace(/\s*[（(][^()（）]*[\u3040-\u30ff\u4e00-\u9fff][^()（）]*[)）]/g, "")
    .replace(/[“”]/g, '"')
    .trim();
}

// 한국어 기사에 한자·일본어 글자가 남아 있으면 번역 실패로 본다
export const hasForeignScript = (text: string) => /[぀-ヿ一-鿿]/.test(text);

const newsId = (url: string) => url.replace(/^https?:\/\//, "").replace(/[^a-zA-Z0-9]/g, "").slice(-40);

// 기사 주제별 설정 (증권 / 중국소식 / 비자 공지)
interface ArticleTopic {
  writer: string;            // AI 역할
  relevance: string;         // 관련 있는 기사 기준
  categories: string[];
  extraRule?: string;
  preferClaude?: boolean;    // true 면 GLM 대신 Claude 가 먼저 씀 (주간 이슈)
}
const MARKET_TOPIC: ArticleTopic = {
  writer: "한국어 경제 기자",
  relevance: "중국 본토·홍콩 증시, 중국 기업, 중국 경제·금융 정책과 관련 있으면 true, 미국 등 다른 나라 증시가 주제이면 false",
  categories: NEWS_CATEGORIES,
  extraRule: "매수·매도 권유나 가격 예측을 하지 마세요.",
};

// 핵심 요약 항목 정리: [{label, text}] 최대 5개, 한자·외국 글자가 섞인 항목은 버림
function cleanKeyPoints(v: any) {
  if (!Array.isArray(v)) return undefined;
  const list = v
    .map((p: any) => ({ label: stripHanzi(String(p?.label || "")).trim().slice(0, 12), text: stripHanzi(String(p?.text || "")).trim().slice(0, 200) }))
    .filter((p: any) => p.text.length >= 5 && !hasForeignScript(p.label + p.text))
    .slice(0, 5);
  return list.length >= 2 ? list : undefined;
}

// 기사 1건 → AI 한국어 기사 (주제와 관련 없으면 null)
async function writeKoreanArticle(raw: any, topic: ArticleTopic = MARKET_TOPIC) {
  const body = raw.body || (raw.lang === "ko" ? await fetchKoreanArticleText(raw.url) : await fetchArticleText(raw.url)) || raw.intro;
  const system =
    `당신은 재중 한인을 위한 ${topic.writer}입니다. 기사를 읽고 한국 독자를 위한 한국어 기사로 다시 씁니다. ` +
    "규칙: 1) 모든 문장은 한국어로만 쓰고 한자·일본어 글자를 쓰지 마세요(인명·지명·기업명은 한글 표기). " +
    `2) 원문에 없는 사실·숫자를 지어내지 마세요. ${topic.extraRule ? `3) ${topic.extraRule} ` : ""}` +
    "반드시 JSON 객체 하나만 출력하세요.";
  const user =
    `relevant 기준: ${topic.relevance}\n` +
    `형식: {"relevant":true,"category":"${topic.categories.join("|")} 중 하나","title":"한국어 제목(40자 이내)",` +
    `"summary":"한국어 2문장 요약",` +
    `"keyPoints":[{"label":"항목 이름 2~6자(예: 시행일·대상·금액·이유·영향)","text":"원문에 있는 핵심 사실을 30자 안팎 개조식으로 짧게(예: 250개 기업·7000명 채용)"}] (3~5개, 날짜·숫자·대상이 있으면 꼭 넣기),` +
    `"content":"한국어 본문 4~6문단(문단 사이는 빈 줄), 600~1000자",` +
    `"source":"언론사·기관 이름 한글 표기"}\n\n` +
    `출처: ${raw.source}\n제목: ${raw.title}\n본문:\n${body}`;

  // 결과 검사: 문제가 있으면 이유를 돌려줌
  const problem = (r: any) => {
    if (!r.relevant) return r.blocked ? "blocked" : "irrelevant";
    const t = stripHanzi(String(r.title || "")), c = stripHanzi(String(r.content || ""));
    if (!t || c.length < 100) return "short";
    if (hasForeignScript(t) || hasForeignScript(c)) return "foreign";
    return null;
  };

  // GLM 먼저 (오류·검열이면 callAIJson 안에서 Claude 로 넘어감)
  const firstTry = topic.preferClaude && hasClaude()
    ? callClaude(system, user, 4000).then(extractJsonObject).catch(() => callAIJson(system, user, 4000))
    : callAIJson(system, user, 4000);
  let result: any = await firstTry.catch((e) => {
    if (e instanceof GLMBlockedError) return { relevant: false, blocked: true }; // Claude 키가 없을 때 검열 거부
    throw e;
  });
  // GLM 글이 너무 짧거나 한자가 남았으면 Claude 로 한 번 더
  const first = problem(result);
  if ((first === "short" || first === "foreign") && hasClaude()) {
    result = await viaClaude(`기사 품질 문제(${first})`, async () => extractJsonObject(await callClaude(system, user, 4000)))
      .catch(() => result);
  }

  // 버린 이유를 원문에 표시 (상태 기록·재시도 판단용)
  const reason = problem(result);
  if (reason) { raw._reason = reason; return null; }
  return {
    id: newsId(raw.url),
    title: stripHanzi(String(result.title)),
    summary: stripHanzi(String(result.summary || "")),
    keyPoints: cleanKeyPoints(result.keyPoints),
    content: stripHanzi(String(result.content)),
    category: topic.categories.includes(result.category) ? result.category : topic.categories[0],
    originalTitle: raw.title,
    source: raw.lang === "ko" ? String(raw.source) : result.source && !hasForeignScript(String(result.source)) ? String(result.source) : "중국 현지 언론",
    sourceOriginal: String(raw.source || ""), // 원문 언론사 이름 (중국어 그대로, 출처 표시용)
    url: raw.url,
    publishedAt: raw.publishedAt,
    ...(raw.city ? { city: raw.city } : {}),
    ...(raw.pickKind ? { pickKind: raw.pickKind } : {}),
  };
}

// 새 원문 목록 → AI 기사 작성 → 기존 기사와 합쳐 저장 (중복 원문은 건너뜀)
// 서버 함수는 한 번에 쓸 수 있는 시간이 정해져 있어서(약 2.5~6분), 이 안에서만 새 기사를 시작하고 한 건씩 바로 저장한다
const ARTICLE_TIME_BUDGET_MS = 110_000;

// 보관 개수 정리: 운영자가 '고정'한 기사는 개수와 상관없이 남기고, 나머지는 최신 maxStored 건만 남김
function keepLatest(items: any[], maxStored: number) {
  const sorted = [...items].sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  let unpinned = 0;
  return sorted.filter((i) => i.pinned || ++unpinned <= maxStored);
}

async function writeAndStoreArticles(key: string, raws: any[], topic: ArticleTopic, maxNew: number, maxStored = 40) {
  const started = Date.now();
  const cached = (await kv.get(key).catch(() => null)) || {};
  // 관련 없음·검열로 버린 원문 + 운영자가 삭제한 기사 (skippedUrls; 예전 skipped 는 시험 중 잘못 쌓인 것이라 쓰지 않음)
  const known = new Set([...(cached.items || []).map((i: any) => i.url), ...(cached.skippedUrls || [])]);
  const candidates = raws.filter((r) => !known.has(r.url)).slice(0, maxNew * 3);
  const reasons: Record<string, number> = {};
  const newItems: any[] = [];
  const newSkipped: string[] = [];
  let items: any[] = [];
  let added = 0;
  const failures: string[] = [];

  // 저장할 때마다 최신 저장값을 다시 읽어 합친다 (작성 중에 운영자가 고치거나 지운 내용을 덮어쓰지 않도록)
  const save = async () => {
    const latest = (await kv.get(key).catch(() => null)) || {};
    const latestItems: any[] = (latest.items || []).filter((i: any) => i.content);
    const removed = new Set<string>(latest.skippedUrls || []);
    const have = new Set(latestItems.map((i: any) => i.url));
    items = keepLatest([...newItems.filter((i) => !have.has(i.url) && !removed.has(i.url)), ...latestItems], maxStored);
    await kv.set(key, {
      ...latest,
      items,
      skipped: undefined,
      skippedUrls: [...new Set([...newSkipped, ...(latest.skippedUrls || [])])].slice(0, 500),
      updatedAt: new Date().toISOString(),
    });
  };

  // 동시에 2건씩, 시간 안에서만
  for (let k = 0; k < candidates.length && added < maxNew && Date.now() - started < ARTICLE_TIME_BUDGET_MS; k += 2) {
    const batch = candidates.slice(k, k + 2);
    const results = await Promise.allSettled(batch.map((r) => writeKoreanArticle(r, r._topic || topic)));
    results.forEach((r, n) => {
      if (r.status === "fulfilled" && r.value) {
        newItems.unshift(r.value);
        added++;
      } else if (r.status === "fulfilled") {
        const reason = batch[n]._reason || "unknown";
        reasons[reason] = (reasons[reason] || 0) + 1;
        // 관련 없음·검열 거부는 다시 보지 않고, 번역 품질 문제는 다음에 다시 시도
        if (reason === "irrelevant" || reason === "blocked") newSkipped.unshift(batch[n].url);
      } else {
        failures.push(r.reason?.message || "unknown"); // 일시적 오류는 다음 실행 때 다시 시도
        console.error(`Article failed: ${r.reason?.message}`);
      }
    });
    await save();
  }
  if (!candidates.length) await save();
  return { items, added, candidates: candidates.length, reasons, failures: failures.slice(0, 3), seconds: Math.round((Date.now() - started) / 1000) };
}

// withBriefing: 매일 오전 9:30 예약 실행 때만 '개장 브리핑'을 새로 쓴다 (평소 1시간 갱신은 기사만)
async function refreshNews({ withBriefing: forceBriefing = false } = {}) {
  let withBriefing = forceBriefing;
  const cached = (await kv.get(NEWS_KEY).catch(() => null)) || {};
  // 예전 방식(링크만 있는) 뉴스와 증시와 무관한 원문으로 쓴 기사는 버린다
  const before = (cached.items || []).length;
  const kept = (cached.items || []).filter((i: any) => i.content && MARKET_TITLE_RE.test(i.originalTitle || ""));
  if (kept.length < before) {
    withBriefing = true; // 걸러낸 기사가 있으면 브리핑도 새로 씀
    await kv.set(NEWS_KEY, { ...cached, items: kept });
  }
  const raws = (await fetchChineseNews()).filter((r: any) => MARKET_TITLE_RE.test(r.title));
  const result = await writeAndStoreArticles(NEWS_KEY, raws, MARKET_TOPIC, NEWS_NEW_PER_RUN, NEWS_MAX_STORED);
  await kv.set("automation:last:market-news", { ok: true, ...result, items: undefined, at: new Date().toISOString() });
  const items = result.items;
  if (items.length === 0) {
    throw new Error(`작성된 기사 없음 (원문 ${raws.length}건, 후보 ${result.candidates}건, 버린 이유: ${JSON.stringify(result.reasons)}, 오류: ${result.failures.join(" / ") || "없음"})`);
  }
  // AI 개장 브리핑: 지수 + 뉴스 제목으로 3~5줄 요약 (실패해도 뉴스는 저장)
  let briefing = "";
  if (withBriefing || !cached.briefing) try {
    const quotes = (await kv.get(QUOTES_KEY))?.quotes || [];
    const indexes = quotes.filter((q: any) => q.type === "index")
      .map((q: any) => `${q.name} ${q.price.toFixed(2)} (${q.percent >= 0 ? "+" : ""}${q.percent.toFixed(2)}%)`);
    briefing = (await callAI(
      "당신은 재중 한인을 위한 중국 증시 브리핑 작성자입니다. 사실만 간결하게 한국어로만 씁니다(한자·일본어 글자 금지). " +
      "특정 종목의 매수·매도를 권하거나 가격을 예측하지 마세요.",
      `중국 증시 개장(오전 9시 30분)을 앞둔 재중 한인을 위해, 직전 거래일 지수와 최근 뉴스를 바탕으로 ` +
      `오늘 눈여겨볼 중국·홍콩 증시 흐름을 '- '로 시작하는 3~5줄로 정리해 주세요. 다른 말은 쓰지 마세요.\n\n` +
      `지수: ${indexes.join(", ") || "정보 없음"}\n뉴스: ${items.slice(0, 10).map((i: any) => i.title).join(" / ")}`,
      1500,
    )).replace(/<think>[\s\S]*?<\/think>/g, "").trim();
  } catch (e) {
    console.error(`Briefing failed: ${e.message}`);
  }

  const now = new Date().toISOString();
  const latest = (await kv.get(NEWS_KEY).catch(() => null)) || {};
  const data = {
    ...latest,
    briefing: briefing || cached.briefing || "",
    briefingAt: briefing ? now : cached.briefingAt || null,
    updatedAt: now,
  };
  await kv.set(NEWS_KEY, data);
  return data;
}

app.get("/make-server-c6687586/market/news", async (c) => {
  const cached = await kv.get(NEWS_KEY).catch(() => null);
  // AI 기사(본문 포함)만 보여 준다. 예전 형식만 있으면 바로 새로 만든다.
  const articles = (cached?.items || []).filter((i: any) => i.content && MARKET_TITLE_RE.test(i.originalTitle || ""));
  const stale = !cached || articles.length === 0 || Date.now() - new Date(cached.updatedAt).getTime() > NEWS_TTL_MS;
  if (stale) {
    // 동시에 여러 번 갱신하지 않도록 잠금
    const lock = await kv.get(NEWS_LOCK_KEY).catch(() => null);
    if (!lock || Date.now() - lock.at > NEWS_LOCK_MS) {
      await kv.set(NEWS_LOCK_KEY, { at: Date.now() });
      runInBackground(
        refreshNews()
          .catch((e) => kv.set("automation:last:market-news", { ok: false, error: e.message, at: new Date().toISOString() }))
          .finally(() => kv.del(NEWS_LOCK_KEY)),
      );
    }
  }
  // AI 요약은 시간이 걸리므로 저장된 뉴스를 바로 돌려준다
  return c.json({
    success: true,
    items: articles,
    briefing: cached?.briefing || "",
    briefingAt: cached?.briefingAt || null,
    updatedAt: cached?.updatedAt || null,
    refreshing: stale,
  });
});

// 매일 오전 9:30(중국 시간) 예약 실행 - Supabase Cron 이 호출
// 비밀값 CRON_SECRET 과 같은 값을 x-cron-secret 헤더로 보내야 실행된다
app.post("/make-server-c6687586/market/refresh", async (c) => {
  const secret = Deno.env.get("CRON_SECRET");
  if (!secret || c.req.header("x-cron-secret") !== secret) {
    return c.json({ success: false, error: "권한이 없습니다." }, 403);
  }
  await kv.set(NEWS_LOCK_KEY, { at: Date.now() });
  runInBackground(
    refreshQuotes()
      .catch((e) => console.error(`Scheduled quotes failed: ${e.message}`))
      .then(() => refreshNews({ withBriefing: true }))
      .then((d) => console.log(`Scheduled refresh done: ${d.items.length} articles`))
      .finally(() => kv.del(NEWS_LOCK_KEY)),
  );
  return c.json({ success: true, started: true });
});

// ===== AI 자동화: 아침 브리핑 · 중국소식 · 오늘의 질문 · 비자 공지 =====
// Supabase Cron 이 /automation/run/:job 을 정해진 시간에 호출한다 (설정: SERVER_DEPLOY_GUIDE.md)

// --- 아침 브리핑 (08:00): 원/위안 환율 + 도시별 날씨 + 오늘의 소식 3줄 ---
const MORNING_KEY = "daily:morning";
// 맨 앞 도시(연태)가 아침 브리핑에 크게 나오는 기준 도시, 나머지는 주요 도시 칩으로
const WEATHER_CITIES = [
  { name: "연태", lat: 37.46, lon: 121.45 },
  { name: "북경", lat: 39.90, lon: 116.40 },
  { name: "상해", lat: 31.23, lon: 121.47 },
  { name: "청도", lat: 36.07, lon: 120.38 },
  { name: "위해", lat: 37.51, lon: 122.12 },
  { name: "대련", lat: 38.91, lon: 121.61 },
  { name: "심양", lat: 41.80, lon: 123.43 },
  { name: "심천", lat: 22.54, lon: 114.06 },
];

// WMO 날씨 코드 → 한국어
export function weatherText(code: number) {
  if (code === 0) return "맑음";
  if (code <= 3) return "구름";
  if (code === 45 || code === 48) return "안개";
  if (code >= 51 && code <= 57) return "이슬비";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "비";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "눈";
  if (code >= 95) return "뇌우";
  return "흐림";
}

async function fetchCnyKrw() {
  const res = await fetchWithTimeout("https://open.er-api.com/v6/latest/CNY", {}, 8000);
  const json = await res.json();
  const rate = Number(json?.rates?.KRW);
  if (!isFinite(rate) || rate <= 0) throw new Error("환율 정보 없음");
  return rate;
}

async function fetchWeather() {
  const lat = WEATHER_CITIES.map((c) => c.lat).join(",");
  const lon = WEATHER_CITIES.map((c) => c.lon).join(",");
  const res = await fetchWithTimeout(
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&daily=temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max&timezone=Asia%2FShanghai&forecast_days=1`,
    {}, 8000,
  );
  const json = await res.json();
  const list = Array.isArray(json) ? json : [json];
  return WEATHER_CITIES.map((city, i) => {
    const d = list[i]?.daily;
    return d ? {
      city: city.name,
      max: Math.round(d.temperature_2m_max[0]),
      min: Math.round(d.temperature_2m_min[0]),
      rain: d.precipitation_probability_max?.[0] ?? null,
      desc: weatherText(Number(d.weather_code[0])),
    } : null;
  }).filter(Boolean);
}

async function runMorningBriefing() {
  const prev = (await kv.get(MORNING_KEY).catch(() => null)) || {};
  const [rate, weather] = await Promise.all([
    fetchCnyKrw().catch((e) => { console.error(`Rate failed: ${e.message}`); return null; }),
    fetchWeather().catch((e) => { console.error(`Weather failed: ${e.message}`); return []; }),
  ]);
  // 오늘의 소식 3줄: 최근 중국소식·증권 기사 제목으로만 작성 (없는 소식을 지어내지 않음)
  const recent = [
    ...((await kv.get(CHINA_NEWS_KEY).catch(() => null))?.items || []).slice(0, 5),
    ...((await kv.get(NEWS_KEY).catch(() => null))?.items || []).filter((i: any) => i.content).slice(0, 3),
  ];
  let lines: string[] = [];
  if (recent.length) {
    try {
      const text = (await callAI(
        "당신은 재중 한인을 위한 아침 뉴스 브리핑 작성자입니다. 한국어로만 쓰고 한자·일본어 글자를 쓰지 마세요. 주어진 기사 외의 내용은 쓰지 마세요.",
        `아래 기사 제목·요약 중 재중 한인에게 가장 중요한 3개를 골라, 각각 한 줄(40자 이내)로 정리하세요. ` +
        `'- '로 시작하는 3줄만 출력하세요.\n\n` + recent.map((i: any) => `${i.title}: ${i.summary}`).join("\n"),
        1500,
      )).replace(/<think>[\s\S]*?<\/think>/g, "");
      lines = text.split("\n").map((l) => l.replace(/^[-•\s]+/, "").trim()).filter((l) => l && !hasForeignScript(l)).slice(0, 3);
    } catch (e) {
      console.error(`Morning lines failed: ${e.message}`);
    }
  }
  const data = {
    date: formatDate(new Date()),
    rate: rate ? { krwPerCny: rate, prev: prev.rate?.krwPerCny ?? null } : prev.rate || null,
    weather: weather.length ? weather : prev.weather || [],
    lines: lines.length ? lines : [],
    createdAt: new Date().toISOString(),
  };
  await kv.set(MORNING_KEY, data);
  return data;
}

// --- 중국소식 (12:00): 생활·정책 뉴스 2건 + 연태·청도 소식이 있으면 각 1건 ---
const CHINA_NEWS_KEY = "news:china";
const AI_ARTICLES_MAX_STORED = 100; // 중국소식·비자 공지 보관 개수 (고정 기사는 별도)
const CHINA_NEWS_SOURCES = [
  "https://feed.mix.sina.com.cn/api/roll/get?pageid=155&lid=1686&num=30&page=1", // 국내 생활 (교통·연휴 등)
  "https://feed.mix.sina.com.cn/api/roll/get?pageid=153&lid=2510&num=30&page=1", // 国内
  "https://feed.mix.sina.com.cn/api/roll/get?pageid=153&lid=2669&num=30&page=1", // 社会
];
const CHINA_TOPIC: ArticleTopic = {
  writer: "한국어 생활 정보 기자",
  relevance: "중국에 사는 외국인의 생활에 실제 영향을 주는 정책·생활 소식(교통, 결제·금융, 물가, 휴일·연휴, 의료, 교육, 출입국, 통신, 날씨 재해)이면 true, " +
    "정치 행사·외교·사건사고·연예·스포츠면 false",
  categories: ["교통", "결제·금융", "물가", "휴일", "의료", "교육", "생활"],
};

const CHINA_CITY_KEYWORDS: Record<string, string[]> = {
  옌타이: ["烟台"],
  칭다오: ["青岛"],
  웨이하이: ["威海"],
  대련: ["大连"],
};

// 도시별 지역 언론 — 목록 페이지에서 날짜가 든 기사 주소와 제목을 읽는다 (회원 지역 소식용)
// city 는 화면의 도시 대표 이름(src/utils/region.ts 의 key)과 같게 쓴다
const CITY_NEWS_SOURCES: { city: string; url: string; link: RegExp; must?: RegExp; source: string }[] = [
  {
    city: "옌타이",
    url: "http://news.shm.com.cn/",
    link: /^https?:\/\/news\.shm\.com\.cn\/(\d{4})-(\d{2})\/(\d{2})\/content_\d+\.htm$/,
    must: /烟台|芝罘|莱山|福山|牟平|蓬莱|龙口|莱阳|莱州|招远|栖霞|海阳|黄渤海/, // 수모망 첫 화면에는 전국 기사도 섞여 있음
    source: "水母网",
  },
  {
    city: "옌타이",
    url: "http://www.jiaodong.net/news/yantai/", // 胶东在线 '烟台新闻' 칸 (연태 소식만, GB2312)
    link: /^https?:\/\/www\.jiaodong\.net\/news\/system\/(\d{4})\/(\d{2})\/(\d{2})\/\d+\.shtml$/,
    source: "胶东在线",
  },
  {
    city: "칭다오",
    url: "https://news.qingdaonews.com/",
    link: /^https?:\/\/news\.qingdaonews\.com\/qingdao\/(\d{4})-(\d{2})\/(\d{2})\/content_\d+\.htm$/,
    source: "青岛新闻网",
  },
];
const CITY_NEWS_PER_RUN = 2; // 한 번 실행에 도시마다 새로 쓰는 기사 수

// 두 제목이 거의 같은 소식인지 (글자 두 개씩 묶어 60% 넘게 겹치면 같은 소식 — 水母网·胶东在线에 같은 기사가 함께 실림)
function sameStory(a: string, b: string) {
  const grams = (s: string) => { const t = s.replace(/[\s\d·，。、“”"'：:！!？?（）()\-]/g, ""); const g = new Set<string>(); for (let i = 0; i < t.length - 1; i++) g.add(t.slice(i, i + 2)); return g; };
  const ga = grams(a), gb = grams(b);
  if (!ga.size || !gb.size) return false;
  let hit = 0;
  for (const x of ga) if (gb.has(x)) hit++;
  return hit / Math.min(ga.size, gb.size) >= 0.6;
}

async function fetchCityNews() {
  const out: any[] = [];
  const seen = new Set<string>();
  for (const s of CITY_NEWS_SOURCES) {
    try {
      const res = await fetchWithTimeout(s.url);
      if (!res.ok) continue;
      const html = await readHtml(res);
      for (const m of html.matchAll(/<a[^>]+href="([^"]+)"[^>]*>([^<]{6,80})<\/a>/g)) {
        const url = m[1].trim();
        const title = m[2].replace(/&nbsp;/g, " ").replace(/[\u200b\s]+/g, " ").trim();
        const d = url.match(s.link);
        if (!d || seen.has(url) || (s.must && !s.must.test(title))) continue;
        const publishedAt = new Date(`${d[1]}-${d[2]}-${d[3]}T09:00:00+08:00`);
        if (Date.now() - publishedAt.getTime() > NEWS_MAX_AGE_MS) continue;
        seen.add(url);
        if (out.some((o) => o.city === s.city && sameStory(o.title, title))) continue; // 다른 사이트에 실린 같은 소식
        out.push({ title, intro: "", url, source: s.source, publishedAt: publishedAt.toISOString(), city: s.city });
      }
    } catch (e) {
      console.error(`City news source failed (${s.url}): ${e.message}`);
    }
  }
  return out.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

// --- 재중 한인사회 소식 (한국어 언론: 아주경제 [중국 옌타이를 알다] 연재, 재외동포신문 도시 검색) → 그 도시 '지역 소식'
const KOREAN_NEWS_PER_RUN = 4; // 한 번 실행에 새로 쓰는 한인사회 기사 수 (드물게 올라와서 적게)
const koreanTopic = (city: string): ArticleTopic => ({
  writer: "재중 한인사회 소식 기자",
  relevance: `기사가 중국 ${city}(그 도시의 한인회·한인상공회·한국학교·한국 기업·한중 교류·한국 관광객·항공편·생활 정보 포함)에 관한 내용이면 true, ` +
    `${city}와 관계없거나 이름만 스쳐 지나가는 기사면 false`,
  categories: ["한인사회", "교류", "교육", "경제", "생활"],
  extraRule: "원문은 한국어 기사입니다. 문장을 그대로 베끼지 말고 핵심 사실(언제·어디서·누가·무엇을)을 새로 정리해 쓰세요. 사람 이름·직함·단체 이름은 원문 그대로 쓰세요.",
});

async function fetchKoreanArticleText(url: string) {
  try {
    const res = await fetchWithTimeout(url, { headers: { "User-Agent": "Mozilla/5.0 (sinaview news bot)" } }, 8000);
    return res.ok ? koreanArticleText(await res.text()) : "";
  } catch {
    return "";
  }
}

async function fetchKoreanCityNews() {
  const lists = await Promise.all(KOREAN_CITY_SOURCES.map(async (s) => {
    try {
      const res = await fetchWithTimeout(s.url, { headers: { "User-Agent": "Mozilla/5.0 (sinaview news bot)" } }, 10000);
      return res.ok ? parseKoreanList(s, await res.text()) : [];
    } catch (e) {
      console.error(`Korean city news source failed (${s.url}): ${e.message}`);
      return [];
    }
  }));
  return mergeKoreanLists(lists);
}

// --- 주중국 대한민국 대사관 · 총영사관 (외교부 공관 사이트) → 중국소식 맨 앞 (총영사관 글은 그 도시 지역 소식)
// 같은 사이트가 주소 세 개로 열림: 서버에서 열리는 것부터 차례로 시도하고, 기사 주소는 늘 첫 주소로 적어 같은 글이 두 번 안 올라가게 함
// 처음 들어오면 쿠키를 주고 같은 주소로 다시 보냄(307) → 쿠키를 붙여 다시 요청
// 목록의 글은 링크가 아니라 f_view('글번호') 버튼이라 글번호·제목·날짜를 표에서 직접 읽는다
const MOFA_HOSTS = ["https://cn.mofa.go.kr", "https://www.mofa.go.kr", "https://overseas.mofa.go.kr"];
const EMBASSY = "주중국 대한민국 대사관";
interface MofaBoard {
  mission: string;   // 공관 주소 칸 (cn-ko = 대사관, cn-qingdao-ko = 칭다오 총영사관 …)
  id: string;        // 게시판 번호
  name: string;      // 게시판 이름
  source: string;    // 기사에 적는 출처
  city?: string;     // 총영사관 글: 이 도시 지역 소식 (제목에 관할 다른 도시가 나오면 그 도시)
  cities?: string[];
}
const QINGDAO = { mission: "cn-qingdao-ko", source: "주칭다오 대한민국 총영사관", city: "칭다오", cities: ["옌타이", "웨이하이", "칭다오"] };
const SHENYANG = { mission: "cn-shenyang-ko", source: "주선양 대한민국 총영사관", city: "선양", cities: ["대련", "선양"] };
const EMBASSY_BOARDS: MofaBoard[] = [
  { mission: "cn-ko", id: "m_1237", name: "영사소식", source: EMBASSY },
  { mission: "cn-ko", id: "m_23095", name: "공지사항", source: EMBASSY },
  { mission: "cn-ko", id: "m_26911", name: "해외여행안전정보", source: EMBASSY },
  { ...QINGDAO, id: "m_24477", name: "일반 공지" },
  { ...QINGDAO, id: "m_26553", name: "안전 공지" },
  { ...SHENYANG, id: "m_638", name: "공지사항" },
];
const EMBASSY_VISA_BOARD: MofaBoard = { mission: "cn-ko", id: "m_1248", name: "사증 관련 공지사항", source: EMBASSY }; // → 비자/서류
const EMBASSY_MAX_AGE_MS = 30 * 24 * 3600 * 1000; // 공관 글은 드물어서 30일까지
const EMBASSY_PER_RUN = 3; // 대사관·총영사관 돌아가며
const mofaTopic = (source: string): ArticleTopic => ({
  writer: "한국어 영사·안전 안내 담당자",
  relevance: "재중 한국인에게 필요한 영사 안내, 비자·출입국·여권, 안전 공지, 법·제도 변화, 사기·해킹 주의, 항공편·순회영사 안내, " +
    "또는 공관이 한인회·교민·유학생·한국 기업과 함께한 행사·교류 소식이면 true, 채용·입찰·공사 공고나 외교 의전·인사 소식이면 false",
  categories: ["영사 공지", "안전", "출입국", "한인사회", "생활"],
  extraRule: `${source} 공지입니다. 날짜·대상·해야 할 일·연락처·사이트 주소가 있으면 빠짐없이 그대로 쓰고, 공지에 없는 내용은 덧붙이지 마세요. ` +
    `제목 앞에 ${source === EMBASSY ? "[대사관]" : "[총영사관]"}을 붙이세요.`,
});

async function mofaFetch(url: string, timeout = 10000) {
  const headers: Record<string, string> = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36" };
  for (let i = 0; i < 4; i++) {
    const res = await fetchWithTimeout(url, { headers, redirect: "manual" }, timeout);
    if (res.status < 300 || res.status >= 400) return res;
    const cookie = res.headers.get("set-cookie");
    if (cookie) headers["Cookie"] = cookie.split(/,(?=\s*\w+=)/).map((c) => c.split(";")[0].trim()).join("; ");
    url = new URL(res.headers.get("location") || url, url).toString();
  }
  throw new Error("대사관 사이트 이동이 너무 많음");
}

// 공관 사이트의 한 화면(/cn-ko/brd/… 꼴의 경로)을 열리는 주소로 — 한 번 열린 주소는 공관마다 기억
const mofaHostFor: Record<string, string> = {};
async function mofaOpen(path: string) {
  const mission = path.split("/")[1];
  const hosts = [...new Set([mofaHostFor[mission], ...MOFA_HOSTS].filter(Boolean))] as string[];
  let last: any = null;
  for (const host of hosts) {
    try {
      const res = await mofaFetch(host + path, 8000);
      if (res.ok) { mofaHostFor[mission] = host; return res; }
      last = new Error(`HTTP ${res.status}`);
    } catch (e) {
      last = e;
    }
  }
  throw last || new Error("공관 사이트를 열지 못함");
}

const boardPath = (b: MofaBoard) => `/${b.mission}/brd/${b.id}`;
function mofaCity(b: MofaBoard, title: string) {
  if (!b.city) return undefined;
  return (b.cities || []).find((c) => (CITY_NAMES[c] || [c]).some((n) => title.includes(n))) || b.city;
}

export function parseEmbassyList(html: string, board: MofaBoard) {
  const out: any[] = [];
  for (const m of html.matchAll(/f_view\('(\d+)'\)[^"]*"[^>]*>([\s\S]*?)<\/a>([\s\S]{0,1500}?)<\/tr>/g)) {
    const date = m[3].match(/(20\d\d)-(\d\d)-(\d\d)/);
    const title = m[2].replace(/<span[^>]*>\s*NEW\s*<\/span>/gi, "").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").replace(/^NEW\s*/, "").trim();
    if (!date || title.length < 4) continue;
    const city = mofaCity(board, title);
    out.push({
      title, intro: "", lang: "ko",
      url: `${MOFA_HOSTS[0]}${boardPath(board)}/view.do?seq=${m[1]}`,
      source: board.source,
      board: board.name,
      publishedAt: new Date(`${date[1]}-${date[2]}-${date[3]}T10:00:00+08:00`).toISOString(),
      ...(city ? { city } : {}),
    });
  }
  return out;
}

export function embassyBodyText(html: string) {
  const k = html.indexOf('class="bo_con"');
  if (k < 0) return "";
  const i = html.indexOf(">", k) + 1;
  const util = html.indexOf('class="bo_util"', i);
  const end = util > i ? html.lastIndexOf("<", util) : -1; // 다음 칸의 여는 태그 앞에서 끊음
  return html.slice(i, end > i ? end : i + 60000)
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, "")
    .replace(/<(br|\/p|\/div|\/tr|\/li)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&[a-z]+;/g, "")
    .split("\n").map((l) => l.replace(/\s+/g, " ").replace(/ ([,.)])/g, "$1").trim()).filter(Boolean)
    .join("\n").slice(0, 5000);
}

// 게시판마다 읽은 글 수 (자동화 상태에 남겨 어느 게시판이 안 읽히는지 볼 수 있게)
async function fetchMofaBoards(boards: MofaBoard[], counts: Record<string, number> = {}) {
  const lists = await Promise.all(boards.map(async (b) => {
    const label = `${b.source.replace(/^주| 대한민국/g, "")} ${b.name}`;
    try {
      const res = await mofaOpen(`${boardPath(b)}/list.do`);
      const list = parseEmbassyList(await res.text(), b);
      counts[label] = list.length;
      return list;
    } catch (e) {
      console.error(`Embassy board failed (${label}): ${e.message}`);
      counts[label] = -1;
      return [];
    }
  }));
  const seen = new Set<string>();
  return lists.flat()
    .filter((r) => Date.now() - new Date(r.publishedAt).getTime() <= EMBASSY_MAX_AGE_MS)
    .filter((r) => !seen.has(r.title) && !seen.has(r.url) && seen.add(r.title) && seen.add(r.url)) // 맨 위 고정 글·두 게시판에 같은 글이 함께 올라옴
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}
const fetchEmbassyNotices = (counts?: Record<string, number>) => fetchMofaBoards(EMBASSY_BOARDS, counts);

// 화면 모양을 몰라도: 본문 안에서 글 제목을 찾아 그 아래 글자를 '이전글·다음글·목록' 전까지 읽음
export function textAfterTitle(html: string, title: string) {
  const clean = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<head[\s\S]*?<\/head>/gi, "");
  const key = title.replace(/\s+/g, " ").trim().slice(0, 12);
  if (key.length < 4) return "";
  const lines = clean
    .replace(/<(br|\/p|\/div|\/tr|\/li|\/h\d|\/dd|\/dt)[^>]*>/gi, "\n").replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&[a-z]+;/g, "")
    .split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  const at = lines.findIndex((l) => l.includes(key));
  if (at < 0) return "";
  const out: string[] = [];
  for (const l of lines.slice(at + 1)) {
    if (/^(이전글|다음글|이전 글|다음 글|목록|첨부파일 ?없음|공공누리|이 페이지에서 제공하는 정보에 만족|담당부서)/.test(l)) break;
    out.push(l);
    if (out.join("\n").length > 5000) break;
  }
  return out.join("\n").slice(0, 5000);
}

async function embassyArticleBody(url: string, errs?: string[], title = "") {
  try {
    const res = await mofaOpen(new URL(url).pathname + new URL(url).search);
    const html = await res.text();
    const text = embassyBodyText(html) || (title ? textAfterTitle(html, title) : "");
    if (text.length >= 40) return text;
    // 공관마다 글 화면 모양이 조금 달라 본문 칸(bo_con)이 없으면: 한글 문단(<p>)만 모아 씀 + 다음에 고칠 수 있게 칸 이름을 남김
    const pageTitle = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").replace(/\s+/g, " ").trim().slice(0, 50);
    const hasTitle = title ? html.includes(title.slice(0, 12)) : false;
    errs?.push(`${new URL(url).pathname.split("/")[1]} 본문 못 읽음 (${html.length}자, 화면 제목 '${pageTitle}', 글 제목 ${hasTitle ? "있음" : "없음"})`.slice(0, 200));
    const rest = koreanArticleText(html).split("\n")
      .filter((l) => !/주소|전화|팩스|우편번호|copyright|개인정보|저작권|대표번호|이메일|근무시간|바로가기/i.test(l)).join("\n");
    return rest.length >= 120 ? rest : ""; // 사이트 아래쪽 안내 글만 남으면 버림
  } catch (e) {
    errs?.push(String(e?.message || e).slice(0, 80));
    return "";
  }
}

// 공관 글 본문은 한 건씩 차례로 (한꺼번에 여러 건 열면 사이트가 막는 듯함), 정해진 시간 안에서만
async function embassyBodies(list: any[], errs: string[], budgetMs = 40000) {
  const started = Date.now();
  for (const r of list) {
    if (Date.now() - started > budgetMs) break;
    r.body = await embassyArticleBody(r.url, errs, r.title);
  }
}

// --- KOTRA 해외시장뉴스 (dream.kotra.or.kr) 중국 무역관 글만 → 중국소식
// 목록은 페이지가 부르는 JSON 주소를 그대로 씀 (나라 코드 156 = 중국). 칭다오·다롄 무역관 글은 그 도시 '지역 소식'으로
const KOTRA_BASE = "https://dream.kotra.or.kr";
const KOTRA_BBS = "242,244,322,245,246,444,464,518,505,484,519"; // 해외시장뉴스 전체 분류
const KOTRA_MAX_AGE_MS = 7 * 24 * 3600 * 1000; // 7일 안의 새 글만, 없으면 그날은 건너뜀
const KOTRA_PER_RUN = 1; // 한 번 실행 시간(150초) 안에 끝나게
const KOTRA_CITY: Record<string, string> = { 칭다오무역관: "칭다오", 다롄무역관: "대련" };
const KOTRA_TOPIC: ArticleTopic = {
  writer: "재중 한인을 위한 한국어 경제·생활 기자",
  relevance: "중국에 사는 한국인·한국 기업에 도움이 되는 중국 경제정책, 세금·규제, 투자 환경, 지역 경제, 소비·산업 동향이면 true, " +
    "중국과 관계가 적거나 특정 원자재 시세만 다루는 글이면 false",
  categories: ["경제", "규제·세금", "투자", "산업", "생활"],
  extraRule: "원문은 KOTRA 중국 무역관 보고서입니다. 문장을 그대로 베끼지 말고 핵심 사실과 숫자만 새로 정리하고, 마지막 문단에 재중 한국인·한국 기업에 어떤 의미인지 쓰세요. 투자 권유는 하지 마세요.",
};

const decodeEntities = (s: string) => s
  .replace(/&middot;/g, "·").replace(/&hellip;/g, "…").replace(/&#39;/g, "'").replace(/&quot;/g, '"')
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");

async function fetchKotraChina() {
  const form = new URLSearchParams({
    SITE_NO: "3", MENU_ID: "70", CONTENTS_NO: "1", bbsGbn: "00", bbsSn: KOTRA_BBS, pNewsGbn: KOTRA_BBS,
    pageNo: "1", pagePerCnt: "10", pRegnCd: "01", pNatCd: "156",
  });
  const res = await fetchWithTimeout(`${KOTRA_BASE}/ajaxf/frNews/getKotraBoardList.do`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8", "X-Requested-With": "XMLHttpRequest", "User-Agent": "Mozilla/5.0" },
    body: form.toString(),
  }, 10000);
  if (!res.ok) throw new Error(`KOTRA HTTP ${res.status}`);
  const list: any[] = (await res.json())?.data?.list || [];
  return list
    .filter((x) => x.NAT === "중국" && x.NTT_SN && x.NTT_SJ)
    .map((x) => ({
      title: decodeEntities(String(x.NTT_SJ)).trim(),
      intro: decodeEntities(String(x.SMMAR_CN || "")).replace(/\s+/g, " ").trim(),
      url: `${KOTRA_BASE}/kotranews/cms/news/actionKotraBoardDetail.do?SITE_NO=3&MENU_ID=70&CONTENTS_NO=1&bbsGbn=${x.BBS_SN}&bbsSn=${x.BBS_SN}&pNttSn=${x.NTT_SN}`,
      source: `KOTRA ${x.KBC || "중국"}`,
      lang: "ko",
      city: KOTRA_CITY[x.KBC] || undefined,
      publishedAt: new Date(`${String(x.OTHBC_DT || x.REG_DT).slice(0, 10)}T10:00:00+08:00`).toISOString(),
    }))
    .filter((r) => Date.now() - new Date(r.publishedAt).getTime() <= KOTRA_MAX_AGE_MS);
}

export function kotraBodyText(html: string) {
  const k = html.indexOf('class="view_txt"');
  if (k < 0) return "";
  const i = html.indexOf(">", k) + 1;
  const end = html.indexOf("txt_copyRightHolder", i);
  return decodeEntities(html.slice(i, end > i ? end : i + 60000)
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, "")
    .replace(/<(br|\/p|\/div|\/tr|\/li|\/h\d)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, ""))
    .split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean)
    .join("\n").slice(0, 6000);
}

async function kotraArticleBody(url: string) {
  try {
    const res = await fetchWithTimeout(url, { headers: { "User-Agent": "Mozilla/5.0" } }, 10000);
    return res.ok ? kotraBodyText(await res.text()) : "";
  } catch {
    return "";
  }
}

// 도시마다 하나씩 돌아가며 고름 (한 도시 소식만 몰리지 않게)
function pickByCity(raws: any[], max: number) {
  const byCity = new Map<string, any[]>();
  for (const r of raws) byCity.set(r.city, [...(byCity.get(r.city) || []), r]);
  const out: any[] = [];
  for (let round = 0; out.length < max && [...byCity.values()].some((l) => l.length > round); round++) {
    for (const list of byCity.values()) if (list[round] && out.length < max) out.push(list[round]);
  }
  return out;
}

async function runChinaNews() {
  const mofaCounts: Record<string, number> = {};
  const [raws, cityRaws, koreanRaws, embassyRaws, kotraRaws] = await Promise.all([
    fetchChineseNews(CHINA_NEWS_SOURCES),
    fetchCityNews().catch(() => []),
    fetchKoreanCityNews().catch(() => []),
    fetchEmbassyNotices(mofaCounts).catch(() => []),
    fetchKotraChina().catch((e) => { console.error(`KOTRA failed: ${e.message}`); return []; }),
  ]);
  await addWeeklyIssuePool(raws).catch((e) => console.error(`주간 이슈 후보 저장 실패: ${e.message}`));
  const cached = (await kv.get(CHINA_NEWS_KEY).catch(() => null)) || {};
  const known = new Set([...(cached.items || []).map((i: any) => i.url), ...(cached.skippedUrls || [])]);
  // 지역 언론 기사: 도시마다 아직 안 쓴 것 몇 건 (관련 없으면 버려지니 넉넉히 후보로)
  const fromCity = CITY_NEWS_SOURCES.flatMap((s) => cityRaws.filter((r) => r.city === s.city && !known.has(r.url)).slice(0, CITY_NEWS_PER_RUN * 2));
  // 전국 목록에 나온 도시 소식도 도시 이름을 붙여 먼저
  const fromKeyword = Object.entries(CHINA_CITY_KEYWORDS)
    .flatMap(([city, keywords]) => raws.filter((raw) => keywords.some((keyword) => `${raw.title} ${raw.intro}`.includes(keyword))).slice(0, 1).map((raw) => ({ ...raw, city })));
  const local = [...fromCity, ...fromKeyword].filter((raw, index, array) => array.findIndex((item) => item.url === raw.url) === index);
  const localUrls = new Set(local.map((raw) => raw.url));
  const general = raws.filter((raw) => !localUrls.has(raw.url));
  const cityCount = new Set(local.map((raw) => raw.city)).size;
  // 한인사회 소식(한국어 언론)은 드물어서 맨 먼저, 도시마다 돌아가며 최대 4건 (옌타이 먼저) — 도시 주제로 따로 판단
  // 옌타이(sinaview 기본 지역, 아주경제 연재)가 먼저 차례를 받게 — 나머지 도시는 최신순으로 돌아가며
  const koreanFresh = koreanRaws.filter((r) => !known.has(r.url))
    .sort((a, b) => Number(b.city === "옌타이") - Number(a.city === "옌타이") || Number(b.source === "아주경제") - Number(a.source === "아주경제"));
  const korean = pickByCity(koreanFresh, KOREAN_NEWS_PER_RUN)
    .map((r) => ({ ...r, _topic: koreanTopic(r.city) }));
  // 대사관·총영사관 공지는 가장 중요해서 맨 앞 (새 글만, 대사관·칭다오·선양 돌아가며 한 번에 최대 3건, 본문은 쿠키 붙여 따로 읽음)
  // 본문을 못 읽은 글이 있으면 다음 후보로 (같은 글에 막혀 그 공관 글이 계속 밀리지 않게)
  const embassy = pickByCity(embassyRaws.filter((r) => !known.has(r.url)), EMBASSY_PER_RUN * 2);
  const mofaErrs: string[] = [];
  const embassyOk: any[] = [];
  const mofaStarted = Date.now();
  for (const r of embassy) {
    if (embassyOk.length >= EMBASSY_PER_RUN || Date.now() - mofaStarted > 40000) break;
    r.body = await embassyArticleBody(r.url, mofaErrs, r.title);
    r._topic = mofaTopic(r.source);
    if (r.body) embassyOk.push(r);
  }
  await kv.set("automation:last:china-news-sources", {
    at: new Date().toISOString(),
    공관게시판: mofaCounts, 공관새글: embassy.length, 공관본문읽음: embassyOk.length, 공관본문오류: mofaErrs.slice(0, 3), 한인사회후보: koreanRaws.length, KOTRA후보: kotraRaws.length, 도시언론후보: cityRaws.length, 전국후보: raws.length,
  }).catch(() => {});
  // KOTRA 중국 무역관 글 (새 글만 한 번에 1건)
  const kotra = kotraRaws.filter((r) => !known.has(r.url)).slice(0, KOTRA_PER_RUN);
  for (const r of kotra) { r.body = await kotraArticleBody(r.url); r._topic = KOTRA_TOPIC; }
  const kotraOk = kotra.filter((r) => r.body);
  // 그다음 도시 소식(도시마다 최대 2건), 전국 생활·정책 소식은 매번 2건을 유지한다
  return writeAndStoreArticles(CHINA_NEWS_KEY, [...embassyOk, ...kotraOk, ...korean, ...local, ...general], CHINA_TOPIC, embassyOk.length + kotraOk.length + korean.length + 2 + cityCount * CITY_NEWS_PER_RUN, AI_ARTICLES_MAX_STORED);
}

// --- 주간 이슈 (일요일 20:00, 주간 인기글 다음): Claude 가 지난 일주일 소식 중 재중 한국인·외국인의 눈길을 끌 것만 골라 씀
//     중요(법·비자·체류·사업 환경이 바뀜) · 필수(꼭 알아야 할 것) · 화제(놀랍거나 재미있는 판결·사건·이색 규정), 최대 4건 → 비자/서류 '주간 이슈' 탭
const WEEKLY_ISSUE_KEY = "news:weekly-issue";
const WEEKLY_ISSUE_LAST_KEY = "news:weekly-issue:last";
const WEEK_MS = 7 * 24 * 3600 * 1000;
const WEEKLY_TITLE_RE = /外国人|外籍|境外|签证|免签|居留|入境|出入境|移民|韩国|韩企|中韩|外资|外商|营商环境|跨境|新规|施行|条例|规定|办法|法律|立法|修订|罚款|处罚|违法|法院|判决|判处|宣判|起诉|拘留|严禁|禁止|个税|社保|支付|驾照|驾驶证/;
const WEEKLY_TOPIC: ArticleTopic = {
  writer: "재중 한국인을 위한 한국어 생활·제도 기자",
  relevance: "중국의 법·규정·비자·체류·출입국·세금·사업 환경 변화, 또는 외국인이 알면 좋은 판결·사건·이색 규정이면 true, 정치 행사·외교·군사면 false",
  categories: ["주간 이슈"],
  extraRule: "언제부터 누구에게 적용되는지, 어기면 어떻게 되는지를 원문에 있는 만큼 분명히 쓰고, 마지막 문단에 재중 한국인·외국인에게 어떤 영향이 있는지 정리하세요. 법률 상담처럼 단정하지 마세요.",
  preferClaude: true,
};

// 매일 중국소식 실행 때 외국인·법·제도 관련 제목을 모아 둔다 (뉴스 목록은 최근 기사만 보여 줘서 일주일 치를 한 번에 못 봄)
const WEEKLY_ISSUE_POOL_KEY = "news:weekly-issue:pool";
async function addWeeklyIssuePool(raws: any[]) {
  const pool: any[] = (await kv.get(WEEKLY_ISSUE_POOL_KEY).catch(() => null)) || [];
  const have = new Set(pool.map((p) => p.url));
  const add = raws.filter((r) => WEEKLY_TITLE_RE.test(r.title) && !have.has(r.url)).map((r) => ({ ...r, kind: "뉴스" }));
  const since = Date.now() - WEEK_MS - 2 * 24 * 3600 * 1000;
  await kv.set(WEEKLY_ISSUE_POOL_KEY, [...add, ...pool].filter((p) => new Date(p.publishedAt).getTime() >= since).slice(0, 300));
}

async function runWeeklyIssue({ force = false } = {}) {
  const last = await kv.get(WEEKLY_ISSUE_LAST_KEY).catch(() => null);
  if (!force && last?.at && Date.now() - new Date(last.at).getTime() < WEEK_MS - 12 * 3600 * 1000) {
    return { skipped: "지난 주간 이슈 뒤 7일이 지나지 않음", last: last.at };
  }
  const since = Date.now() - WEEK_MS - 24 * 3600 * 1000;
  const cands: any[] = [];
  // 1) 중국정부망 최신 정책 (국무원 등이 낸 법령·규정 원문)
  try {
    const res = await fetchWithTimeout("https://www.gov.cn/zhengce/zuixin/ZUIXINZHENGCE.json", {}, 10000);
    const list: any[] = res.ok ? await res.json() : [];
    for (const d of list.slice(0, 80)) {
      const at = new Date(`${d.DOCRELPUBTIME}T10:00:00+08:00`);
      if (!d.TITLE || !d.URL || !(at.getTime() >= since)) continue;
      cands.push({ title: String(d.TITLE), intro: "", url: String(d.URL), source: "中国政府网", publishedAt: at.toISOString(), kind: "공식" });
    }
  } catch (e) {
    console.error(`gov.cn 최신 정책 실패: ${e.message}`);
  }
  // 2) 전국 뉴스 중 외국인·법·제도·사업 환경·판결 이야기: 매일 모아 둔 것 + 지금 목록
  try {
    await addWeeklyIssuePool(await fetchChineseNews(CHINA_NEWS_SOURCES));
  } catch (e) {
    console.error(`주간 이슈 뉴스 목록 실패: ${e.message}`);
  }
  const pool: any[] = (await kv.get(WEEKLY_ISSUE_POOL_KEY).catch(() => null)) || [];
  cands.push(...pool.filter((p) => new Date(p.publishedAt).getTime() >= since));
  const cached = (await kv.get(WEEKLY_ISSUE_KEY).catch(() => null)) || {};
  const known = new Set([...(cached.items || []).map((i: any) => i.url), ...(cached.skippedUrls || [])]);
  const fresh = cands.filter((c, i, a) => !known.has(c.url) && a.findIndex((x) => x.url === c.url) === i).slice(0, 80);
  if (!fresh.length) throw new Error("주간 이슈 후보 기사가 없음");

  // 고르기 (Claude, 없으면 GLM)
  const system = "당신은 중국에 사는 한국인을 위한 편집장입니다. 반드시 JSON 객체 하나만 출력하세요.";
  const user =
    "아래는 지난 일주일 중국 기사 제목입니다. 재중 한국인·외국인의 눈길을 끌 것만 최대 4개 고르세요. 마땅한 게 없으면 적게 골라도 됩니다.\n" +
    "- 중요: 외국인·한국인에게 적용되는 법·비자·체류·출입국·세금·사업 환경이 바뀜\n" +
    "- 필수: 모르면 손해 보거나 벌을 받을 수 있는, 꼭 알아야 할 규정·주의 사항\n" +
    "- 화제: 읽으면 놀랍거나 재미있는 판결·사건·이색 규정\n" +
    "정치 행사·외교·군사·특정 지방 행정 조정·인사 발령은 빼세요.\n" +
    '형식: {"picks":[{"i":번호,"kind":"중요|필수|화제"}]}\n\n' +
    fresh.map((c, i) => `${i}. [${c.kind}] ${c.title}`).join("\n");
  const picked: any = hasClaude()
    ? await callClaude(system, user, 800).then(extractJsonObject).catch(() => callAIJson(system, user, 800))
    : await callAIJson(system, user, 800);
  const kinds = ["중요", "필수", "화제"];
  const picks = (Array.isArray(picked?.picks) ? picked.picks : [])
    .map((p: any) => fresh[Number(p.i)] && { ...fresh[Number(p.i)], pickKind: kinds.includes(p.kind) ? p.kind : "중요" })
    .filter(Boolean)
    .slice(0, 4);
  if (!picks.length) return { skipped: "이번 주는 고를 만한 소식이 없음", candidates: fresh.length };
  const result = await writeAndStoreArticles(WEEKLY_ISSUE_KEY, picks, WEEKLY_TOPIC, picks.length, 60);
  if (result.added) await kv.set(WEEKLY_ISSUE_LAST_KEY, { at: new Date().toISOString(), added: result.added });
  return { ...result, picked: picks.map((p: any) => `[${p.pickKind}] ${p.title}`) };
}

// --- 비자/서류 공지 (17:00): 새 공지가 있을 때만 ---
const VISA_NOTICES_KEY = "notices:visa";
// 대사관 '사증 관련 공지사항'은 fetchMofaBoards 로 따로 읽음 (목록이 링크가 아니라 버튼이라 아래 방식으로는 못 읽음)
const VISA_SOURCES = [
  {
    name: "중국 국가이민관리국",
    url: "https://www.nia.gov.cn/n741440/n741567/index.html",
    link: /\/c\d+\/content\.html/,
  },
];
const VISA_TOPIC: ArticleTopic = {
  writer: "한국어 영사·출입국 안내 담당자",
  relevance: "재중 한인에게 필요한 비자, 거류허가, 출입국, 여권, 영사 서비스, 재외국민 안전 공지이면 true, 기관 행사·인사 소식이면 false",
  categories: ["비자", "출입국", "영사 공지", "안전"],
  extraRule: "공지의 날짜·대상·신청 방법·준비 서류가 있으면 빠짐없이 쓰세요.",
};

// 목록 페이지에서 공지 링크·제목 뽑기
export function extractNoticeLinks(html: string, pageUrl: string, pattern: RegExp) {
  const out: { title: string; url: string }[] = [];
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const href = m[1].replace(/&amp;/g, "&");
    const title = m[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    if (!pattern.test(href) || title.length < 6) continue;
    const url = new URL(href, pageUrl).toString();
    if (!out.some((o) => o.url === url)) out.push({ title, url });
  }
  return out.slice(0, 10);
}

async function fetchPageText(url: string) {
  const res = await fetchWithTimeout(url, {}, 10000);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();
  return html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, "")
    .replace(/<(br|\/p|\/div|\/tr|\/li)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&[a-z]+;/g, "")
    .split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter((l) => l.length > 10)
    .join("\n").slice(0, 4000);
}

async function runVisaNotices() {
  const raws: any[] = [];
  // 대사관 사증 공지 (새 글만, 본문은 쿠키 붙여 따로 읽음) → 맨 앞
  const visaCounts: Record<string, number> = {};
  for (const r of await fetchMofaBoards([EMBASSY_VISA_BOARD], visaCounts).catch(() => [])) raws.push({ ...r, _mofa: true });
  for (const src of VISA_SOURCES) {
    try {
      const res = await fetchWithTimeout(src.url, {}, 10000);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      for (const link of extractNoticeLinks(await res.text(), src.url, src.link)) {
        raws.push({ title: link.title, url: link.url, source: src.name, intro: "", publishedAt: new Date().toISOString() });
      }
    } catch (e) {
      console.error(`Visa source failed (${src.name}): ${e.message}`);
    }
  }
  if (!raws.length) throw new Error("공지 목록을 가져오지 못함");
  // 처음 실행할 때는 기존 공지 중 최신 2건만, 이후에는 새 공지만 작성
  const cached = await kv.get(VISA_NOTICES_KEY).catch(() => null);
  const known = new Set([...(cached?.items || []).map((i: any) => i.url), ...(cached?.skippedUrls || [])]);
  const fresh = raws.filter((r) => !known.has(r.url));
  const visaErrs: string[] = [];
  const freshMofa = fresh.filter((r) => r._mofa).slice(0, 4); // 한 번에 4건까지 (다음 실행에 나머지)
  await embassyBodies(freshMofa, visaErrs);
  await Promise.all(fresh.filter((r) => !r._mofa).map(async (r) => { r.body = await fetchPageText(r.url).catch(() => ""); }));
  await kv.set("automation:last:visa-sources", {
    at: new Date().toISOString(), 공관게시판: visaCounts, 후보: raws.length, 새글: fresh.length,
    공관본문읽음: freshMofa.filter((r) => r.body).length, 공관본문오류: visaErrs.slice(0, 3),
  }).catch(() => {});
  return writeAndStoreArticles(VISA_NOTICES_KEY, fresh.filter((r) => r.body), VISA_TOPIC, 2, AI_ARTICLES_MAX_STORED);
}

// --- 오늘의 질문: 운영자 요청으로 그만 올림 (AI가 질문 글을 만들지 않음) ---
// 예약 실행(question)이 와도 새 글은 만들지 않고, 예전에 올린 "[오늘의 질문]" 글만 게시판에서 지운다
const isDailyQuestionPost = (p: any) => !!p?.isAi && String(p?.title || "").startsWith("[오늘의 질문]");

async function runDailyQuestion() {
  const posts: any[] = (await kv.get(COMMUNITY_POSTS_KEY)) || [];
  const kept = posts.filter((p) => !isDailyQuestionPost(p));
  if (kept.length !== posts.length) await kv.set(COMMUNITY_POSTS_KEY, kept);
  return { skipped: "오늘의 질문은 꺼 두었습니다", removed: posts.length - kept.length };
}

// --- 주간 인기글 정리 (일요일 20:00): 지난 7일 회원 글 TOP 5 를 공지로 ---
const DAY_MS = 24 * 3600 * 1000;

async function runWeeklyTop() {
  const [posts, stats] = await Promise.all([kv.get(COMMUNITY_POSTS_KEY), kv.get(COMMUNITY_STATS_KEY)]);
  const all: any[] = posts || [];
  const s = stats || {};
  const since = Date.now() - 7 * DAY_MS;
  // 점수 = 추천×3 + 댓글×2 + 조회÷10 (AI 글·공지는 제외)
  const ranked = all
    .filter((p) => p.id >= since && !p.isAi && !p.badgeType)
    .map((p) => {
      const st = s[p.id] || {};
      return { ...p, likes: st.likes || 0, comments: st.comments || 0, views: st.views || 0 };
    })
    .map((p) => ({ ...p, score: p.likes * 3 + p.comments * 2 + p.views / 10 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  if (ranked.length < 3) return { skipped: "이번 주 회원 글이 3개 미만" };

  const now = new Date(Date.now() + 8 * 3600 * 1000);
  const label = `${now.getUTCMonth() + 1}월 ${Math.ceil(now.getUTCDate() / 7)}째 주`;
  const lines = ranked.map((p, i) => `${i + 1}. ${p.title}\n   ${p.author} · 추천 ${p.likes} · 댓글 ${p.comments} · 조회 ${p.views}`);
  const post = {
    id: Date.now(),
    title: `[주간 인기글] ${label} TOP ${ranked.length}`,
    content: `이번 주 회원님들이 가장 많이 보고 추천한 글입니다.\n\n${lines.join("\n\n")}\n\n` +
      `게시판에서 제목으로 검색하면 바로 볼 수 있어요. 다음 주에도 좋은 글 기다릴게요!`,
    category: "자유",
    badge: "공지",
    badgeType: "notice",
    isWeekly: true,
    isAi: true,
    author: "차이나뷰",
    authorKey: "ai",
    date: formatDate(new Date()),
    views: 0, likes: 0, comments: 0,
  };
  // 지난주 정리 글은 공지 고정을 푼다 (맨 위에는 최신 정리 글만)
  const unpinned = all.map((p) => (p.isWeekly ? { ...p, badge: undefined, badgeType: undefined } : p));
  await kv.set(COMMUNITY_POSTS_KEY, [post, ...unpinned]);
  return { post };
}

// --- AI 첫 답변 (매시간): 24시간 동안 댓글이 없는 질문 글에 참고 답변 ---
const AI_ANSWERED_KEY = "community:ai-answered";
const AI_ANSWER_PER_RUN = 3;

async function runAiAnswers() {
  const [posts, stats, answered] = await Promise.all([
    kv.get(COMMUNITY_POSTS_KEY), kv.get(COMMUNITY_STATS_KEY), kv.get(AI_ANSWERED_KEY),
  ]);
  const done = new Set<number>(answered || []);
  const s = stats || {};
  const now = Date.now();
  const targets = (posts || [])
    .filter((p: any) => !p.isAi && !done.has(p.id))
    .filter((p: any) => now - p.id >= DAY_MS && now - p.id <= 7 * DAY_MS)   // 1~7일 된 글
    .filter((p: any) => !(s[p.id]?.comments > 0))                           // 아직 댓글 없음
    .slice(0, AI_ANSWER_PER_RUN);

  let added = 0;
  for (const p of targets) {
    done.add(p.id); // 답변하지 않기로 한 글도 다시 보지 않음
    try {
      const result = (await callAIJson(
        "당신은 중국에 사는 한인 커뮤니티의 친절한 도우미입니다. 회원의 질문에 한국어로만 답합니다. " +
        "규칙: 1) 확실하지 않은 내용은 추측하지 말고 '확인이 필요하다'고 쓰세요. 2) 전화번호·주소·가격을 지어내지 마세요. " +
        "3) 비자·법률·의료 질문은 공식 기관 확인을 권하세요. 4) 반드시 JSON 객체 하나만 출력하세요.",
        `아래 게시글이 답을 구하는 질문이면 isQuestion을 true로 하고 도움이 되는 답변을 3~6문장으로 쓰세요. ` +
        `질문이 아니면(후기·판매·잡담) isQuestion을 false로 하세요.\n` +
        `형식: {"isQuestion":true,"answer":"답변"}\n\n분류: ${p.category}\n제목: ${p.title}\n내용: ${String(p.content).slice(0, 1500)}`,
        2000,
      ));
      const answer = String(result.answer || "").trim();
      if (!result.isQuestion || answer.length < 20 || hasForeignScript(answer)) continue;

      const comments = (await kv.get(commentsKey(p.id))) || [];
      if (comments.length) continue; // 그사이 회원 댓글이 달렸으면 건너뜀
      const comment = {
        id: Date.now(),
        author: "차이나뷰 AI",
        authorKey: "ai",
        isAi: true,
        content: `🤖 아직 답변이 없어 AI가 참고 답변을 드려요.\n\n${answer}\n\n※ AI 답변은 틀릴 수 있어요. 경험 있는 회원님들의 댓글도 기다립니다!`,
        date: formatDate(new Date(), true),
      };
      await kv.set(commentsKey(p.id), [comment]);
      await updateStats(p.id, (st) => { st.comments = 1; });
      added++;
    } catch (e) {
      console.error(`AI answer failed (${p.id}): ${e.message}`);
    }
  }
  await kv.set(AI_ANSWERED_KEY, [...done].slice(-500));
  return { checked: targets.length, added };
}

// --- 조회용 주소 ---
app.get("/make-server-c6687586/daily/morning", async (c) => {
  const data = await kv.get(MORNING_KEY).catch(() => null);
  return c.json({ success: true, briefing: data || null });
});

for (const [path, key] of [["/news/china", CHINA_NEWS_KEY], ["/notices/visa", VISA_NOTICES_KEY], ["/news/weekly-issue", WEEKLY_ISSUE_KEY]] as const) {
  app.get(`/make-server-c6687586${path}`, async (c) => {
    const data = await kv.get(key).catch(() => null);
    return c.json({ success: true, items: data?.items || [], updatedAt: data?.updatedAt || null });
  });
}

// --- 예약 실행: POST /automation/run/:job (x-cron-secret 필요) ---
const AUTOMATION_JOBS: Record<string, () => Promise<unknown>> = {
  morning: runMorningBriefing,
  "china-news": runChinaNews,
  question: runDailyQuestion,
  visa: runVisaNotices,
  market: () => refreshQuotes().catch(() => null).then(() => refreshNews({ withBriefing: true })),
  // 일요일 20:00: 주간 인기글 → 주간 이슈 (따로 실행할 때는 weekly-issue: 7일이 안 지나도 실행)
  "weekly-top": async () => ({
    top: await runWeeklyTop().catch((e) => ({ error: e.message })),
    issue: await runWeeklyIssue(),
  }),
  "weekly-issue": () => runWeeklyIssue({ force: true }),
  "ai-answer": runAiAnswers,
};

app.post("/make-server-c6687586/automation/run/:job", async (c) => {
  const secret = Deno.env.get("CRON_SECRET");
  if (!secret || c.req.header("x-cron-secret") !== secret) {
    return c.json({ success: false, error: "권한이 없습니다." }, 403);
  }
  const job = c.req.param("job");
  const run = AUTOMATION_JOBS[job];
  if (!run) return c.json({ success: false, error: `알 수 없는 작업: ${job}` }, 404);
  runInBackground(
    run()
      .then(() => kv.set(`automation:last:${job}`, { ok: true, at: new Date().toISOString() }))
      .catch(async (e) => {
        console.error(`Automation ${job} failed: ${e.message}`);
        await kv.set(`automation:last:${job}`, { ok: false, error: e.message, at: new Date().toISOString() });
      }),
  );
  return c.json({ success: true, started: job });
});

// 자동화 상태 확인 (마지막 실행 결과)
app.get("/make-server-c6687586/automation/status", async (c) => {
  const jobs = [...Object.keys(AUTOMATION_JOBS), "market-news", "claude", "china-news-sources", "visa-sources"];
  const results = await Promise.all(jobs.map((j) => kv.get(`automation:last:${j}`).catch(() => null)));
  return c.json({ success: true, status: Object.fromEntries(jobs.map((j, i) => [j, results[i]])) });
});

// ===== 운영자: AI 콘텐츠 관리 (CSM 화면) =====
// 모든 요청에 x-admin-password 헤더가 비밀값 ADMIN_PASSWORD 와 같아야 한다
const ADMIN_SECTIONS: Record<string, string> = { market: NEWS_KEY, china: CHINA_NEWS_KEY, visa: VISA_NOTICES_KEY };
const AI_TEXT_LIMITS = { title: 200, summary: 1000, content: 10000, category: 30 };

function sameText(a: string, b: string) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

// 통과하면 null, 아니면 돌려줄 오류 응답
async function adminDenied(c: any) {
  const password = Deno.env.get("ADMIN_PASSWORD");
  if (!password) return c.json({ success: false, error: "서버에 ADMIN_PASSWORD 가 설정되지 않았습니다." }, 503);
  if (sameText(c.req.header("x-admin-password") || "", password)) return null;
  await new Promise((r) => setTimeout(r, 1000)); // 비밀번호 대입 시도를 느리게
  return c.json({ success: false, error: "운영자 비밀번호가 틀렸습니다." }, 401);
}

app.post("/make-server-c6687586/admin/check", async (c) => (await adminDenied(c)) || c.json({ success: true }));

// 전체 목록 (사이트 화면과 달리 걸러내지 않고 모두 보여 줌)
app.get("/make-server-c6687586/admin/ai-content", async (c) => {
  const denied = await adminDenied(c);
  if (denied) return denied;
  const [market, china, visa, morning] = await Promise.all(
    [NEWS_KEY, CHINA_NEWS_KEY, VISA_NOTICES_KEY, MORNING_KEY].map((k) => kv.get(k).catch(() => null)),
  );
  const list = (d: any) => (d?.items || []).filter((i: any) => i.content);
  return c.json({
    success: true,
    sections: { market: list(market), china: list(china), visa: list(visa) },
    limits: { market: NEWS_MAX_STORED, china: AI_ARTICLES_MAX_STORED, visa: AI_ARTICLES_MAX_STORED },
    marketBriefing: { text: market?.briefing || "", at: market?.briefingAt || null },
    morning: morning || null,
  });
});

// 운영자가 고른 기사 → 그 도시 '지역 소식' (CSM > AI 콘텐츠 관리 > 링크로 지역 소식 쓰기)
// 링크만 주면 서버가 원문을 읽고, 위챗처럼 못 읽는 글은 본문을 붙여 넣으면 그 글로 쓴다
const MANUAL_CITIES = ["옌타이", "칭다오", "웨이하이", "대련", "선양", "베이징", "상하이", "톈진", "쑤저우", "우시", "난징", "항저우", "광저우", "심천", "우한", "청두", "옌지", "옌볜", "시안"];
const manualTopic = (city: string): ArticleTopic => ({
  writer: "재중 한인 지역 소식 기자",
  relevance: `운영자가 ${city} 지역 소식으로 고른 기사이므로 본문이 있으면 true`,
  categories: ["한인사회", "교류", "교육", "경제", ...CHINA_TOPIC.categories],
  extraRule: "문장을 그대로 베끼지 말고 핵심 사실(언제·어디서·누가·무엇을)을 새로 정리해 쓰세요. 사람 이름·직함·단체 이름은 원문 그대로 쓰세요.",
});
const hangulShare = (s: string) => (s.match(/[가-힣]/g) || []).length / Math.max(1, (s.match(/[가-힣一-鿿]/g) || []).length);

app.post("/make-server-c6687586/admin/china-news/manual", async (c) => {
  const denied = await adminDenied(c);
  if (denied) return denied;
  const body = await c.req.json().catch(() => ({}));
  const url = String(body.url || "").trim();
  const city = String(body.city || "").trim();
  const pasted = String(body.text || "").trim().slice(0, 6000);
  if (!/^https?:\/\/\S+$/.test(url)) return c.json({ success: false, error: "기사 링크(http로 시작하는 주소)를 넣어 주세요." }, 400);
  if (!MANUAL_CITIES.includes(city)) return c.json({ success: false, error: "도시를 골라 주세요." }, 400);
  const data = (await kv.get(CHINA_NEWS_KEY).catch(() => null)) || {};
  if ((data.items || []).some((i: any) => i.url === url)) return c.json({ success: false, error: "이미 올라간 기사입니다." }, 409);

  // 원문 읽기 (붙여 넣은 본문이 있으면 그것을 씀)
  let html = "";
  if (!pasted) {
    try {
      const res = await fetchWithTimeout(url, { headers: { "User-Agent": "Mozilla/5.0 (sinaview news bot)" } }, 10000);
      if (res.ok) html = await readHtml(res);
    } catch { /* 아래에서 안내 */ }
  }
  const meta = (name: string) => html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]+content=["']([^"']+)`, "i"))?.[1] || "";
  const pageTitle = (meta("og:title") || html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").replace(/\s+/g, " ").trim();
  const korean = pasted ? hangulShare(pasted) > 0.5 : hangulShare(html.slice(0, 200000)) > 0.5;
  const text = pasted || (korean ? koreanArticleText(html) : (() => {
    const ps = [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((m) => m[1].replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&[a-z]+;/g, "").trim())
      .filter((s) => s.length >= 20 && /[一-鿿]/.test(s));
    return ps.join("\n").slice(0, 3500);
  })());
  if (text.length < 80) return c.json({ success: false, error: "기사 본문을 읽지 못했습니다. 위챗 글처럼 열리지 않는 글은 본문을 복사해 '본문 붙여 넣기' 칸에 넣어 주세요." }, 422);

  const published = meta("article:published_time") || meta("og:release_date");
  const at = published && !isNaN(Date.parse(published)) ? new Date(published) : new Date();
  const raw: any = {
    title: pageTitle || text.slice(0, 40),
    intro: "",
    body: text,
    url,
    source: String(body.source || "").trim() || new URL(url).hostname.replace(/^www\./, ""),
    publishedAt: at.toISOString(),
    city,
    ...(korean ? { lang: "ko" } : {}),
  };
  try {
    const item = await writeKoreanArticle(raw, manualTopic(city));
    if (!item) return c.json({ success: false, error: `기사를 쓰지 못했습니다 (${raw._reason || "알 수 없음"}). 본문을 붙여 넣어 다시 해 보세요.` }, 422);
    const latest = (await kv.get(CHINA_NEWS_KEY).catch(() => null)) || {};
    const items = keepLatest([{ ...item, manual: true }, ...(latest.items || []).filter((i: any) => i.url !== url)], AI_ARTICLES_MAX_STORED);
    await kv.set(CHINA_NEWS_KEY, {
      ...latest,
      items,
      skippedUrls: (latest.skippedUrls || []).filter((u: string) => u !== url),
      updatedAt: new Date().toISOString(),
    });
    return c.json({ success: true, item });
  } catch (e) {
    return c.json({ success: false, error: `AI 기사 작성 중 오류: ${e.message}` }, 502);
  }
});

// 기사 수정·고정 (보낸 항목만 바꿈)
app.put("/make-server-c6687586/admin/ai-content/:section/:id", async (c) => {
  const denied = await adminDenied(c);
  if (denied) return denied;
  const key = ADMIN_SECTIONS[c.req.param("section")];
  if (!key) return c.json({ success: false, error: "알 수 없는 분류입니다." }, 404);
  const body = await c.req.json().catch(() => ({}));
  const data = (await kv.get(key).catch(() => null)) || {};
  const items: any[] = data.items || [];
  const idx = items.findIndex((i) => i.id === c.req.param("id"));
  if (idx < 0) return c.json({ success: false, error: "기사를 찾을 수 없습니다. 새로고침 후 다시 시도해 주세요." }, 404);
  const next = { ...items[idx] };
  for (const [field, limit] of Object.entries(AI_TEXT_LIMITS)) {
    if (body[field] === undefined) continue;
    const value = String(body[field]).trim();
    if ((field === "title" || field === "content") && !value) return c.json({ success: false, error: "제목과 본문은 비울 수 없습니다." }, 400);
    if (value.length > limit) return c.json({ success: false, error: `${field}는 ${limit}자 이내로 써 주세요.` }, 400);
    next[field] = value;
  }
  if (body.pinned !== undefined) next.pinned = !!body.pinned;
  next.editedAt = new Date().toISOString();
  items[idx] = next;
  await kv.set(key, { ...data, items });
  return c.json({ success: true, item: next });
});

// 기사 삭제 (같은 원문으로 다시 쓰지 않도록 원문 주소를 기억)
app.delete("/make-server-c6687586/admin/ai-content/:section/:id", async (c) => {
  const denied = await adminDenied(c);
  if (denied) return denied;
  const key = ADMIN_SECTIONS[c.req.param("section")];
  if (!key) return c.json({ success: false, error: "알 수 없는 분류입니다." }, 404);
  const data = (await kv.get(key).catch(() => null)) || {};
  const items: any[] = data.items || [];
  const target = items.find((i) => i.id === c.req.param("id"));
  if (!target) return c.json({ success: false, error: "기사를 찾을 수 없습니다." }, 404);
  await kv.set(key, {
    ...data,
    items: items.filter((i) => i !== target),
    skippedUrls: [target.url, ...(data.skippedUrls || [])].slice(0, 500),
  });
  return c.json({ success: true });
});

// 증권 개장 브리핑 문구 수정 (다음 평일 09:30 자동 실행 때 새로 써짐)
app.put("/make-server-c6687586/admin/briefing/market", async (c) => {
  const denied = await adminDenied(c);
  if (denied) return denied;
  const text = String((await c.req.json().catch(() => ({}))).text ?? "").trim();
  if (text.length > 3000) return c.json({ success: false, error: "브리핑은 3000자 이내로 써 주세요." }, 400);
  const data = (await kv.get(NEWS_KEY).catch(() => null)) || {};
  await kv.set(NEWS_KEY, { ...data, briefing: text, briefingAt: new Date().toISOString() });
  return c.json({ success: true });
});

// 아침 브리핑 '오늘의 소식' 줄 수정 (다음 날 08:00 자동 실행 때 새로 써짐)
app.put("/make-server-c6687586/admin/briefing/morning", async (c) => {
  const denied = await adminDenied(c);
  if (denied) return denied;
  const body = await c.req.json().catch(() => ({}));
  const lines = (Array.isArray(body.lines) ? body.lines : []).map((l: unknown) => String(l).trim()).filter(Boolean);
  if (lines.length > 10 || lines.some((l: string) => l.length > 300)) {
    return c.json({ success: false, error: "소식은 10줄, 한 줄 300자 이내로 써 주세요." }, 400);
  }
  const data = await kv.get(MORNING_KEY).catch(() => null);
  if (!data) return c.json({ success: false, error: "아직 아침 브리핑이 없습니다." }, 404);
  await kv.set(MORNING_KEY, { ...data, lines });
  return c.json({ success: true });
});

// ===== 회원 로그인 (Supabase Auth) =====
// 아이디로 가입·로그인할 수 있도록 내부적으로 "아이디@도메인" 이메일을 사용한다 (메일은 보내지 않음)
// 가입된 회원이 생긴 뒤에는 바꾸지 말 것 (바꾸면 기존 회원이 로그인할 수 없음)
const LOGIN_EMAIL_DOMAIN = Deno.env.get("LOGIN_EMAIL_DOMAIN") || "users.example.com";
const toLoginEmail = (username: string) => `${username.toLowerCase()}@${LOGIN_EMAIL_DOMAIN}`;
const USERNAME_RE = /^[a-zA-Z0-9_]{4,20}$/;

const supabaseAdmin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

// 요청 헤더의 로그인 토큰으로 회원 확인 (없거나 틀리면 null)
async function getAuthUser(c: any) {
  const token = c.req.header("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) return null;
  const meta = data.user.user_metadata || {};
  return { id: data.user.id, username: String(meta.username || data.user.email?.split("@")[0] || "회원") };
}

app.post("/make-server-c6687586/auth/signup", async (c) => {
  try {
    const { username, password, region } = await c.req.json();
    if (!USERNAME_RE.test(String(username || ""))) {
      return c.json({ success: false, error: "아이디는 영문·숫자·밑줄(_) 4~20자로 만들어 주세요." }, 400);
    }
    if (String(password || "").length < 6) {
      return c.json({ success: false, error: "비밀번호는 6자리 이상이어야 합니다." }, 400);
    }
    const { error } = await supabaseAdmin.auth.admin.createUser({
      email: toLoginEmail(String(username)),
      password: String(password),
      email_confirm: true,
      user_metadata: { username: String(username), region: String(region || "") },
    });
    if (error) {
      const taken = /already|registered|exists/i.test(error.message);
      return c.json({ success: false, error: taken ? "이미 사용 중인 아이디입니다." : error.message }, taken ? 409 : 400);
    }
    return c.json({ success: true });
  } catch (error) {
    console.error(`Signup error: ${error.message}`);
    return c.json({ success: false, error: error.message }, 500);
  }
});

// 아이디·비밀번호 로그인 → 브라우저에서 supabase.auth.setSession() 으로 사용할 세션 반환
app.post("/make-server-c6687586/auth/login", async (c) => {
  try {
    const { username, password } = await c.req.json();
    if (!username || !password) return c.json({ success: false, error: "아이디와 비밀번호를 입력해 주세요." }, 400);
    const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.auth.signInWithPassword({ email: toLoginEmail(String(username)), password: String(password) });
    if (error || !data.session) {
      return c.json({ success: false, error: "아이디 또는 비밀번호가 올바르지 않습니다." }, 401);
    }
    return c.json({
      success: true,
      session: { access_token: data.session.access_token, refresh_token: data.session.refresh_token },
    });
  } catch (error) {
    console.error(`Login error: ${error.message}`);
    return c.json({ success: false, error: error.message }, 500);
  }
});

// ===== 커뮤니티 게시판: 글·댓글·좋아요·조회수 =====
const COMMUNITY_POSTS_KEY = "community:posts";
const COMMUNITY_STATS_KEY = "community:stats";          // { [postId]: { views, likes, comments } } - 예시 글 포함 모든 글
const COMMUNITY_PINNED_KEY = "community:pinned";        // 운영자가 게시판·홈 인기글 맨 위에 고정한 글 id (최근 고정이 앞), 예시 글도 가능
const MAX_PINNED = 10;
const commentsKey = (postId: number) => `community:comments:${postId}`;
// --- 게시판 글(비자/서류·교육·자동차·중국소식) 조회·추천: 글마다 { views, likes: 회원 id 목록 } ---
const BOARD_STAT_ID_RE = /^[\w:.-]{1,200}$/;
const boardStatKey = (board: string, id: string) => `board:stats:${board}:${id}`;
function boardStatParams(c: any) {
  const board = c.req.param("board");
  const id = decodeURIComponent(c.req.param("id"));
  return ["visa", "education", "auto", "news"].includes(board) && BOARD_STAT_ID_RE.test(id) ? { board, id } : null;
}
async function boardStatView(board: string, id: string, userId?: string) {
  const [s, comments] = await Promise.all([kv.get(boardStatKey(board, id)), kv.get(`comments:board-${board}:${id}`)]);
  const likes: string[] = s?.likes || [];
  return { views: s?.views || 0, likes: likes.length, liked: !!userId && likes.includes(userId), comments: (comments || []).length };
}
app.get("/make-server-c6687586/board/:board/:id/stats", async (c) => {
  const p = boardStatParams(c);
  if (!p) return c.json({ success: false, error: "잘못된 글" }, 400);
  const user = await getAuthUser(c).catch(() => null);
  return c.json({ success: true, stats: await boardStatView(p.board, p.id, user?.id) });
});
// 조회수 +1 (중복 방지는 브라우저에서 세션당 1회)
app.post("/make-server-c6687586/board/:board/:id/view", async (c) => {
  const p = boardStatParams(c);
  if (!p) return c.json({ success: false, error: "잘못된 글" }, 400);
  const key = boardStatKey(p.board, p.id);
  const s = (await kv.get(key)) || { views: 0, likes: [] };
  await kv.set(key, { ...s, views: (s.views || 0) + 1 });
  return c.json({ success: true });
});
// 추천 누르기/취소 (회원당 1번)
app.post("/make-server-c6687586/board/:board/:id/like", async (c) => {
  const p = boardStatParams(c);
  if (!p) return c.json({ success: false, error: "잘못된 글" }, 400);
  const user = await getAuthUser(c);
  if (!user) return requireLogin(c);
  const key = boardStatKey(p.board, p.id);
  const s = (await kv.get(key)) || { views: 0, likes: [] };
  const likes: string[] = s.likes || [];
  await kv.set(key, { ...s, likes: likes.includes(user.id) ? likes.filter((u) => u !== user.id) : [...likes, user.id] });
  return c.json({ success: true, stats: await boardStatView(p.board, p.id, user.id) });
});

const likesKey = (postId: number) => `community:likes:${postId}`; // 좋아요 누른 회원 id 목록
const BOARD_CATEGORIES = ["비자/서류", "교육", "부동산", "자동차", "중고장터", "생활", "자유"];
const MAX_TITLE = 100;
const MAX_CONTENT = 5000;
const MAX_COMMENT = 1000;

function formatDate(d: Date, withTime = false) {
  // 한국/중국 사용자 기준 표시 (UTC+8)
  const t = new Date(d.getTime() + 8 * 3600 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  const date = `${t.getUTCFullYear()}.${pad(t.getUTCMonth() + 1)}.${pad(t.getUTCDate())}`;
  return withTime ? `${date} ${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}` : date;
}

async function updateStats(postId: number, change: (s: { views: number; likes: number; comments: number }) => void) {
  const stats = (await kv.get(COMMUNITY_STATS_KEY)) || {};
  const s = stats[postId] || { views: 0, likes: 0, comments: 0 };
  change(s);
  stats[postId] = s;
  await kv.set(COMMUNITY_STATS_KEY, stats);
  return s;
}

const requireLogin = (c: any) => c.json({ success: false, error: "로그인이 필요합니다." }, 401);

app.get("/make-server-c6687586/community/posts", async (c) => {
  try {
    const [posts, stats, pinned] = await Promise.all([kv.get(COMMUNITY_POSTS_KEY), kv.get(COMMUNITY_STATS_KEY), kv.get(COMMUNITY_PINNED_KEY)]);
    // 예전에 AI가 올린 "오늘의 질문" 글은 보여 주지 않음
    return c.json({ success: true, posts: (posts || []).filter((p: any) => !isDailyQuestionPost(p)), stats: stats || {}, pinned: pinned || [] });
  } catch (error) {
    return c.json({ success: false, error: error.message }, 500);
  }
});

app.post("/make-server-c6687586/community/posts", async (c) => {
  try {
    const user = await getAuthUser(c);
    if (!user) return requireLogin(c);
    const body = await c.req.json();
    const title = String(body.title || "").trim();
    const content = String(body.content || "").trim();
    const category = String(body.category || "");
    const city = body.city ? String(body.city).slice(0, 20) : undefined;

    if (!title || !content) return c.json({ success: false, error: "제목과 내용을 입력해 주세요." }, 400);
    if (title.length > MAX_TITLE || content.length > MAX_CONTENT) {
      return c.json({ success: false, error: `제목은 ${MAX_TITLE}자, 내용은 ${MAX_CONTENT}자 이내로 써 주세요.` }, 400);
    }
    if (!BOARD_CATEGORIES.includes(category)) return c.json({ success: false, error: "분류를 선택해 주세요." }, 400);

    const posts = (await kv.get(COMMUNITY_POSTS_KEY)) || [];
    // 같은 사람이 30초 안에 연속으로 올리는 것 방지
    const last = posts.find((p: any) => p.authorKey === user.id);
    if (last && Date.now() - last.id < 30_000) {
      return c.json({ success: false, error: "잠시 후 다시 시도해 주세요." }, 429);
    }

    const now = new Date();
    const post = {
      id: now.getTime(),
      title, content, category, city,
      author: user.username,
      authorKey: user.id,
      date: formatDate(now),
      views: 0, likes: 0, comments: 0,
    };
    await kv.set(COMMUNITY_POSTS_KEY, [post, ...posts]);
    return c.json({ success: true, post });
  } catch (error) {
    console.error(`Error creating post: ${error.message}`);
    return c.json({ success: false, error: error.message }, 500);
  }
});

app.delete("/make-server-c6687586/community/posts/:id", async (c) => {
  try {
    const user = await getAuthUser(c);
    if (!user) return requireLogin(c);
    const id = Number(c.req.param("id"));
    const posts = (await kv.get(COMMUNITY_POSTS_KEY)) || [];
    const target = posts.find((p: any) => p.id === id);
    if (!target) return c.json({ success: false, error: "글을 찾을 수 없습니다." }, 404);
    if (target.authorKey !== user.id) return c.json({ success: false, error: "본인 글만 삭제할 수 있습니다." }, 403);
    await kv.set(COMMUNITY_POSTS_KEY, posts.filter((p: any) => p.id !== id));
    await Promise.all([kv.del(commentsKey(id)), kv.del(likesKey(id))]);
    return c.json({ success: true });
  } catch (error) {
    return c.json({ success: false, error: error.message }, 500);
  }
});

// 운영자: 게시판 글 상단 고정 / 풀기 → 게시판 목록과 홈 '인기글' 맨 위에 나옴
app.put("/make-server-c6687586/admin/community/pin/:id", async (c) => {
  const denied = await adminDenied(c);
  if (denied) return denied;
  try {
    const id = Number(c.req.param("id"));
    if (!Number.isFinite(id) || id <= 0) return c.json({ success: false, error: "글 번호가 잘못됐습니다." }, 400);
    const body = await c.req.json().catch(() => ({}));
    const list: number[] = ((await kv.get(COMMUNITY_PINNED_KEY)) || []).filter((x: number) => x !== id);
    if (body.pinned) {
      if (list.length >= MAX_PINNED) {
        return c.json({ success: false, error: `고정은 ${MAX_PINNED}개까지 할 수 있습니다. 다른 글의 고정을 먼저 풀어 주세요.` }, 400);
      }
      list.unshift(id);
    }
    await kv.set(COMMUNITY_PINNED_KEY, list);
    return c.json({ success: true, pinned: list });
  } catch (error) {
    return c.json({ success: false, error: error.message }, 500);
  }
});

// 조회수 +1 (중복 방지는 브라우저에서 세션당 1회)
app.post("/make-server-c6687586/community/posts/:id/view", async (c) => {
  try {
    const id = Number(c.req.param("id"));
    if (!id) return c.json({ success: false, error: "잘못된 글 번호" }, 400);
    const s = await updateStats(id, (s) => { s.views += 1; });
    return c.json({ success: true, stats: s });
  } catch (error) {
    return c.json({ success: false, error: error.message }, 500);
  }
});

// 글 상세: 댓글 목록 + 내가 좋아요 눌렀는지
app.get("/make-server-c6687586/community/posts/:id/detail", async (c) => {
  try {
    const id = Number(c.req.param("id"));
    const [comments, likes, user] = await Promise.all([kv.get(commentsKey(id)), kv.get(likesKey(id)), getAuthUser(c)]);
    return c.json({
      success: true,
      comments: comments || [],
      liked: !!user && (likes || []).includes(user.id),
    });
  } catch (error) {
    return c.json({ success: false, error: error.message }, 500);
  }
});

// 좋아요 누르기/취소 (회원당 1번)
app.post("/make-server-c6687586/community/posts/:id/like", async (c) => {
  try {
    const user = await getAuthUser(c);
    if (!user) return requireLogin(c);
    const id = Number(c.req.param("id"));
    const likes: string[] = (await kv.get(likesKey(id))) || [];
    const liked = !likes.includes(user.id);
    const next = liked ? [...likes, user.id] : likes.filter((u) => u !== user.id);
    await kv.set(likesKey(id), next);
    const s = await updateStats(id, (s) => { s.likes = next.length; });
    return c.json({ success: true, liked, stats: s });
  } catch (error) {
    return c.json({ success: false, error: error.message }, 500);
  }
});

app.post("/make-server-c6687586/community/posts/:id/comments", async (c) => {
  try {
    const user = await getAuthUser(c);
    if (!user) return requireLogin(c);
    const id = Number(c.req.param("id"));
    const content = String((await c.req.json()).content || "").trim();
    if (!content) return c.json({ success: false, error: "댓글 내용을 입력해 주세요." }, 400);
    if (content.length > MAX_COMMENT) return c.json({ success: false, error: `댓글은 ${MAX_COMMENT}자 이내로 써 주세요.` }, 400);

    const comments = (await kv.get(commentsKey(id))) || [];
    const now = new Date();
    const comment = { id: now.getTime(), author: user.username, authorKey: user.id, content, date: formatDate(now, true) };
    const next = [...comments, comment];
    await kv.set(commentsKey(id), next);
    const s = await updateStats(id, (s) => { s.comments = next.length; });
    return c.json({ success: true, comment, stats: s });
  } catch (error) {
    return c.json({ success: false, error: error.message }, 500);
  }
});

app.delete("/make-server-c6687586/community/posts/:id/comments/:commentId", async (c) => {
  try {
    const user = await getAuthUser(c);
    if (!user) return requireLogin(c);
    const id = Number(c.req.param("id"));
    const commentId = Number(c.req.param("commentId"));
    const comments = (await kv.get(commentsKey(id))) || [];
    const target = comments.find((cm: any) => cm.id === commentId);
    if (!target) return c.json({ success: false, error: "댓글을 찾을 수 없습니다." }, 404);
    if (target.authorKey !== user.id) return c.json({ success: false, error: "본인 댓글만 삭제할 수 있습니다." }, 403);
    const next = comments.filter((cm: any) => cm.id !== commentId);
    await kv.set(commentsKey(id), next);
    const s = await updateStats(id, (s) => { s.comments = next.length; });
    return c.json({ success: true, stats: s });
  } catch (error) {
    return c.json({ success: false, error: error.message }, 500);
  }
});

// ===== 운전면허 필기 학습 기록: 회원별로 저장해 휴대폰·PC 어디서든 이어서 풀기 (2주 보관) =====
const dlRecordsKey = (userId: string) => `driver-license:records:${userId}`;

app.get("/make-server-c6687586/driver-license/records", async (c) => {
  try {
    const user = await getAuthUser(c);
    if (!user) return requireLogin(c);
    const records = mergeRecords(await kv.get(dlRecordsKey(user.id)), null);
    return c.json({ success: true, records });
  } catch (error) {
    return c.json({ success: false, error: error.message }, 500);
  }
});

// 브라우저에서 바뀐 항목만 보내면 저장된 기록과 합친다
app.post("/make-server-c6687586/driver-license/records", async (c) => {
  try {
    const user = await getAuthUser(c);
    if (!user) return requireLogin(c);
    const body = await c.req.text();
    if (body.length > 1_000_000) return c.json({ success: false, error: "기록이 너무 큽니다." }, 413);
    const changes = sanitizeRecords(JSON.parse(body || "{}").changes);
    const key = dlRecordsKey(user.id);
    await kv.set(key, mergeRecords(await kv.get(key), changes));
    return c.json({ success: true });
  } catch (error) {
    return c.json({ success: false, error: error.message }, 500);
  }
});

Deno.serve(app.fetch);
