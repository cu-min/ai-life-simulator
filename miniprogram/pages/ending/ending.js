/**
 * 结局页面
 */

Page({
  data: {
    ending: null,
    scriptTitle: '',
    isSaving: false
  },

  onLoad(options) {
    try {
      const ending = JSON.parse(decodeURIComponent(options.ending));
      const scriptTitle = decodeURIComponent(options.scriptTitle || '');
      this.setData({ ending, scriptTitle });
    } catch (error) {
      console.error('解析结局数据失败:', error);
      wx.showToast({ title: '数据错误', icon: 'none' });
      setTimeout(() => wx.navigateBack(), 1500);
    }
  },

  // 转发给微信好友（配合 open-type="share" 按钮）
  onShareAppMessage() {
    const { ending, scriptTitle } = this.data;
    const title = ending
      ? `${ending.oneLiner || '我完成了一段人生对话'} · 结局：${ending.mainEnding || ''}`
      : '来体验一段真实的人生对话';
    return {
      title,
      path: '/pages/index/index'
    };
  },

  // 保存结局卡到相册
  onSaveCard() {
    const { ending, scriptTitle } = this.data;
    if (!ending) return;

    wx.getSetting({
      success: (res) => {
        if (res.authSetting['scope.writePhotosAlbum'] === false) {
          wx.showModal({
            title: '需要相册权限',
            content: '请在设置中允许访问相册',
            confirmText: '去设置',
            success: (r) => { if (r.confirm) wx.openSetting(); }
          });
          return;
        }
        this._drawAndSaveCard(ending, scriptTitle);
      }
    });
  },

  _drawAndSaveCard(ending, scriptTitle) {
    this.setData({ isSaving: true });

    const query = wx.createSelectorQuery();
    query.select('#ending-canvas').fields({ node: true, size: true }).exec((res) => {
      const canvas = res[0].node;
      const ctx = canvas.getContext('2d');

      // 卡片尺寸 375 x 500（逻辑像素），3:4 比例
      const W = 375;
      const H = 500;
      canvas.width = W;
      canvas.height = H;

      // 背景渐变
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#2c2c3e');
      grad.addColorStop(1, '#1a1a2e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // 产品名
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.font = '500 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('人生对话', W / 2, 44);

      // 分割线
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(40, 58);
      ctx.lineTo(W - 40, 58);
      ctx.stroke();

      // 剧本标题
      if (scriptTitle) {
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.font = '400 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(scriptTitle, W / 2, 84);
      }

      // 结局类型
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 36px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`「${ending.mainEnding || ''}」`, W / 2, 160);

      // 一句话总结（自动换行）
      const oneLiner = ending.oneLiner || '';
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = '400 16px sans-serif';
      ctx.textAlign = 'center';
      this._wrapText(ctx, oneLiner, W / 2, 210, W - 80, 26);

      // 分割线
      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(60, 290);
      ctx.lineTo(W - 60, 290);
      ctx.stroke();

      // 关系变化
      if (ending.relationshipChange) {
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.font = '400 13px sans-serif';
        ctx.textAlign = 'center';
        const rel = `${ending.relationshipChange.before} → ${ending.relationshipChange.after}`;
        ctx.fillText(rel, W / 2, 320);
      }

      // 底部文案
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.font = '400 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('那些没说出口的话，在这里说出来', W / 2, H - 40);

      // 导出图片
      wx.canvasToTempFilePath({
        canvas,
        success: (r) => {
          wx.saveImageToPhotosAlbum({
            filePath: r.tempFilePath,
            success: () => {
              this.setData({ isSaving: false });
              wx.showToast({ title: '已保存到相册', icon: 'success' });
            },
            fail: (err) => {
              this.setData({ isSaving: false });
              if (err.errMsg && err.errMsg.includes('auth deny')) {
                wx.showModal({
                  title: '需要相册权限',
                  content: '请在设置中允许访问相册',
                  confirmText: '去设置',
                  success: (r) => { if (r.confirm) wx.openSetting(); }
                });
              } else {
                wx.showToast({ title: '保存失败', icon: 'none' });
              }
            }
          });
        },
        fail: () => {
          this.setData({ isSaving: false });
          wx.showToast({ title: '生成图片失败', icon: 'none' });
        }
      });
    });
  },

  // canvas 文字自动换行
  _wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    if (!text) return;
    const chars = text.split('');
    let line = '';
    let currentY = y;
    for (let i = 0; i < chars.length; i++) {
      const testLine = line + chars[i];
      if (ctx.measureText(testLine).width > maxWidth && line) {
        ctx.fillText(line, x, currentY);
        line = chars[i];
        currentY += lineHeight;
      } else {
        line = testLine;
      }
    }
    if (line) ctx.fillText(line, x, currentY);
  },

  // 重新选择（返回剧本列表）
  onRestart() {
    wx.navigateBack({ delta: 1 });
  },

  // 换个剧本（返回首页）
  onChangeScript() {
    wx.navigateBack({ delta: 2 });
  }
});
