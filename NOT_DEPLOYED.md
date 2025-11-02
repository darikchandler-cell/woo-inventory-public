# ⚠️ Not Deployed - Pending Changes

## Last Deployed Commit
**Commit**: `c6b76bc` - "feat: consolidate all agent changes - WooCommerce integration, email, and PDF enhancements"  
**Deployed**: November 2, 2025 (via Vercel CLI)  
**Status**: ✅ Live in production

---

## 🔴 Not Deployed (1 commit ahead)

### Commit: `34de7b4` - "fix: restore drag and drop logo upload functionality"
**Date**: November 2, 2025, 14:19:58  
**Status**: ⚠️ **NOT DEPLOYED**

### Changes:
- **File Modified**: `components/Settings.tsx`
- **Lines Changed**: +112 insertions, -30 deletions
- **Total Changes**: 142 lines modified

### What's Missing:
1. ✅ **Drag and Drop Logo Upload**
   - Re-added drag and drop handlers (`onDragOver`, `onDragLeave`, `onDrop`)
   - Enhanced logo upload area with visual drag-and-drop zone
   - Users can drag logos onto both empty and existing logo areas
   - Improved UX with hover effects and clear instructions
   - Consolidated logo processing into reusable `processLogoFile` function

2. ✅ **Visual Improvements**
   - Drag-and-drop zone styling with hover effects
   - Better user feedback messages
   - Improved accessibility with tooltips

---

## 📊 Summary

| Feature | Status | Impact |
|---------|--------|--------|
| Drag & Drop Logo Upload | ⚠️ Not Deployed | Users cannot drag and drop logos - must use file picker |
| Logo Upload Visual Zone | ⚠️ Not Deployed | Less intuitive UI for logo uploads |
| Logo Replacement UX | ⚠️ Not Deployed | Cannot drag new logo over existing one |

---

## 🚀 Deploy Now

To deploy the missing changes:

```bash
vercel --prod
```

This will deploy commit `34de7b4` which restores the drag-and-drop logo upload functionality.

---

## 📝 What Was Deployed Earlier (c6b76bc)

✅ WooCommerce Integration Enhancements
✅ Order Status Handling
✅ Grouped SKU Support  
✅ Email Enhancements
✅ Purchase Order PDF Attachments
✅ Production URL Fixes

---

## ⚠️ Current Gap

**Production has**: WooCommerce integration, email features, PDF attachments  
**Production missing**: Drag-and-drop logo upload (users must use file picker button)

