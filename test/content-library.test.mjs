import { test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { readFile } from "node:fs/promises";

// Only synthetic task rows and static frontend files, no running backend or user profile.
test("library filters all rows, moves across pages, keeps source names, and preserves tasks on deletion", async t => {
  const browser = await chromium.launch({channel:"chrome"});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1440,height:960}});
  const errors=[],writes=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("dialog",d=>d.accept());
  page.setDefaultTimeout(3500);
  const tasks=Array.from({length:17},(_,i)=>({
    id:"CONTENT-20260101-"+String(i+1).padStart(2,"0"), title:i<15?"同名稿件":"其他稿件",
    stage:i<16?"writing":"editing", status:i<15?"DRAFTED":"ARCHIVED", updatedAt:"2026-01-01"
  }));
  await page.route("**/*", async r=>{
    const path=new URL(r.request().url()).pathname;
    if(r.request().method()!=="GET"){ writes.push(path); return r.abort(); }
    if(path==="/api/workbench/tasks")return r.fulfill({json:{tasks},headers:{"X-Workbench-Revision":"joint-20261226.1"}});
    if(path.startsWith("/api/"))return r.fulfill({json:{}});
    if(path==="/")return r.fulfill({body:'<!doctype html><html lang="zh"><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/studio.css"><link rel="stylesheet" href="/studio-usability.css"><link rel="stylesheet" href="/ink.css"><body><main id="studio-workspace" class="studio"></main><script type="module" src="/studio.js"></script></body></html>',contentType:"text/html"});
    if(!/^\/[a-z-]+\.(js|css)$/.test(path))return r.abort();
    return r.fulfill({body:await readFile(new URL("../public"+path,import.meta.url)),contentType:path.endsWith("js")?"text/javascript":"text/css"});
  });
  const by=label=>page.getByRole("button",{name:label,exact:true});
  const first=css=>page.locator(css).first();
  const tab=name=>page.locator(".ink-tab").filter({hasText:name});
  const name=page.getByPlaceholder("输入新分类名称");
  const search=page.getByPlaceholder("搜索标题、编号或下一步");
  await page.goto("http://localhost/");
  await first(".ink-pick").waitFor();
  assert.match(await first(".ink-pick").textContent(),/20260101-01/);
  await tab("已归档").click();
  assert.equal(await page.locator(".ink-pick").count(),2);
  await tab("全部").click();
  await first(".ink-star").click();
  await search.fill("同名稿件");
  await by("批量整理").click();
  await by("全选筛选结果").click();
  await by("下一页").click();
  assert.equal(await page.locator('.ink-check[aria-pressed=true]').count(),3);
  await by("移动到分类").click();
  await name.fill("系列 A");
  await by("新建并移入").click();
  await page.reload();
  await tab("系列 A").click();
  assert.match(await page.locator(".studio-pagination").innerText(),/15 项/);
  await first(".ink-folder").click();
  await page.getByPlaceholder("可留空，以原题显示").fill("分镜重点");
  await by("保存简称").click();
  await search.fill("分镜重点");
  assert.equal(await page.locator(".ink-pick").count(),1);
  await search.fill("同名稿件");
  assert.match(await first(".ink-pick").textContent(),/分镜重点/);
  await by("分类管理").click();
  await by("改名").click(); await name.fill("系列 B"); await by("保存改名").click();
  assert.equal(await tab("系列 B").getAttribute("aria-pressed"),"true");
  await tab("星标").click();
  assert.equal(await page.locator(".ink-pick").count(),1);
  await first(".ink-clear").click();
  await page.setViewportSize({width:360,height:800});
  await by("分类管理").click();
  await by("删除").click();
  await tab("未分类").click();
  assert.match(await page.locator(".studio-pagination").textContent(),/17 项/);
  await page.locator('.ink-lane[data-stage=writing]').click();
  assert.match(await page.locator(".studio-pagination").textContent(),/15 项/);
  await page.getByLabel("任务状态").selectOption("ARCHIVED");
  assert.equal(await page.locator(".ink-pick").count(),1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
  assert.deepEqual(writes,[]);
});
