"use client";

import { AlertTriangle, BookOpen, X } from "lucide-react";

export function ConfirmTemplateModal({
  onSave, onDiscard, onCancel,
}: {
  onSave: () => void; onDiscard: () => void; onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-6">
      <div className="flex w-full max-w-md flex-col rounded-md bg-white shadow-2xl">
        <div className="border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-600" />
            <h2 className="text-base font-bold">套用模板</h2>
          </div>
        </div>
        <div className="p-5">
          <p className="text-sm leading-6 text-slate-600">套用模板将清空当前画布。是否保存当前工作流再套用？</p>
        </div>
        <div className="flex gap-3 border-t border-slate-200 px-5 py-4">
          <button type="button" className="rounded-md border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50" onClick={onCancel}>取消</button>
          <div className="flex-1" />
          <button type="button" className="rounded-md border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50" onClick={onDiscard}>不保存</button>
          <button type="button" className="rounded-md bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800" onClick={onSave}>保存并套用</button>
        </div>
      </div>
    </div>
  );
}

export function ClearCanvasModal({
  onSave, onDiscard, onCancel,
}: {
  onSave: () => void; onDiscard: () => void; onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-6">
      <div className="flex w-full max-w-md flex-col rounded-md bg-white shadow-2xl">
        <div className="border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-red-600" />
            <h2 className="text-base font-bold">清空画布</h2>
          </div>
        </div>
        <div className="p-5">
          <p className="text-sm leading-6 text-slate-600">这将清空当前画布上的所有节点和连线。是否保存当前工作流？</p>
        </div>
        <div className="flex gap-3 border-t border-slate-200 px-5 py-4">
          <button type="button" className="rounded-md border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50" onClick={onCancel}>取消</button>
          <div className="flex-1" />
          <button type="button" className="rounded-md border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50" onClick={onDiscard}>不保存</button>
          <button type="button" className="rounded-md bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800" onClick={onSave}>保存并清空</button>
        </div>
      </div>
    </div>
  );
}

export function TutorialModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-6">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-md bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-teal-700" />
            <h2 className="text-base font-bold">新手操作教程</h2>
          </div>
          <button type="button" className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900" onClick={onClose} title="关闭"><X className="h-4 w-4" /></button>
        </div>
        <div className="min-h-0 overflow-y-auto p-5">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-md border border-slate-200 p-4"><h3 className="mb-2 text-sm font-bold">1. 先设置模型</h3><p className="text-sm leading-6 text-slate-600">打开右侧「设置」，在 Provider 卡片中新建模型，填写 API Key 和模型 ID。</p></div>
            <div className="rounded-md border border-slate-200 p-4"><h3 className="mb-2 text-sm font-bold">2. 上传参考图</h3><p className="text-sm leading-6 text-slate-600">左侧上传图片后点击素材即可加入画布。</p></div>
            <div className="rounded-md border border-slate-200 p-4"><h3 className="mb-2 text-sm font-bold">3. 搭建流程</h3><p className="text-sm leading-6 text-slate-600">拖入提示词、参数、生成节点，用连线连接。</p></div>
            <div className="rounded-md border border-slate-200 p-4"><h3 className="mb-2 text-sm font-bold">4. 选择模型</h3><p className="text-sm leading-6 text-slate-600">在生成节点属性中选择模型卡片，图片和视频模型都可选。</p></div>
            <div className="rounded-md border border-slate-200 p-4"><h3 className="mb-2 text-sm font-bold">5. 点击生成</h3><p className="text-sm leading-6 text-slate-600">选中生成节点后点击顶部「生成」按钮。</p></div>
            <div className="rounded-md border border-slate-200 p-4"><h3 className="mb-2 text-sm font-bold">6. 暂存工作流</h3><p className="text-sm leading-6 text-slate-600">把满意的画布保存到工作流面板，随时切换。</p></div>
          </div>
        </div>
      </div>
    </div>
  );
}
