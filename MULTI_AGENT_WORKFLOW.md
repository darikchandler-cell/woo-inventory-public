# Multi-Agent Collaboration Workflow

## The Problem

When multiple AI agents work on the same repository simultaneously, their changes can overwrite each other. This happened when:

1. **Agent A** worked on WooCommerce integration features
2. **Agent B** added drag-and-drop logo upload functionality  
3. **Agent A's** commit overwrote **Agent B's** drag-and-drop code
4. Result: Drag-and-drop was lost from the deployed version

## Why This Happens

- Git commits are sequential - each commit can overwrite previous uncommitted changes
- When consolidating changes, it's easy to miss features from other agents
- No coordination mechanism between agents
- Files can be completely replaced rather than merged

## Solution: Coordinated Workflow

### 1. **Always Check What Others Have Done First**

Before making changes, each agent should:

```bash
# Check git status
git status

# See what files have been modified
git diff

# Check recent commits
git log --oneline -10

# See what's in the working directory vs what's committed
git diff HEAD
```

### 2. **Never Commit Without Reviewing ALL Changes**

Before committing, check:

```bash
# See ALL modified files
git status

# Review each file's changes
git diff components/Settings.tsx
git diff utils/woocommerce.ts
# etc. for all files

# Verify no features are missing
grep -r "drag.*drop\|onDrop\|onDragOver" components/
```

### 3. **Feature-Specific Commits**

Instead of one big "consolidate all changes" commit, use separate commits:

```bash
# Commit each feature separately
git add components/Settings.tsx
git commit -m "feat: drag and drop logo upload"

git add utils/woocommerce.ts
git commit -m "feat: WooCommerce grouped SKU support"

git add utils/email.ts  
git commit -m "feat: production email URL detection"
```

This makes it easier to:
- See what each agent added
- Identify missing features
- Revert specific changes if needed

### 4. **Pre-Commit Checklist**

Before committing, verify:

- [ ] All modified files reviewed (`git diff`)
- [ ] No existing features removed (search for key functions)
- [ ] All agent features preserved
- [ ] Build passes (`npm run build`)
- [ ] No TypeScript errors
- [ ] Functionality works as expected

### 5. **Use Git Features to Prevent Conflicts**

#### Stash and Merge Strategy

If working on same files:

```bash
# Agent 1: Stash changes before committing
git stash push -m "WIP: logo drag-drop feature"

# Agent 2: Commit their changes
git commit -am "feat: WooCommerce features"

# Agent 1: Apply stash and resolve conflicts
git stash pop
# Fix any conflicts
git commit -am "feat: logo drag-drop feature"
```

#### Branch Strategy (Recommended)

For major features, use branches:

```bash
# Each agent works on their branch
git checkout -b feature/logo-drag-drop
# ... make changes ...
git commit -m "feat: logo drag-drop"

git checkout -b feature/woocommerce-integration  
# ... make changes ...
git commit -m "feat: WooCommerce features"

# Merge both into main
git checkout main
git merge feature/logo-drag-drop
git merge feature/woocommerce-integration
```

### 6. **Feature Detection Script**

Create a simple script to verify all features are present:

```bash
#!/bin/bash
# verify-features.sh

echo "Checking for drag and drop logo upload..."
grep -q "onDragOver\|onDrop" components/Settings.tsx && echo "✅ Drag-drop found" || echo "❌ Drag-drop MISSING"

echo "Checking for WooCommerce grouped SKUs..."
grep -q "bundleComponents\|linkedToSku" components/DataContext.tsx && echo "✅ Grouped SKUs found" || echo "❌ Grouped SKUs MISSING"

echo "Checking for PDF attachments..."
grep -q "generatePOPDFBase64\|attachments" components/PurchaseOrders.tsx && echo "✅ PDF attachments found" || echo "❌ PDF attachments MISSING"
```

## Best Practices

### ✅ DO:
- Review ALL changes before committing
- Commit features separately when possible
- Use descriptive commit messages
- Check git status before making changes
- Verify build passes before committing
- Search codebase for existing functionality before removing code

### ❌ DON'T:
- Commit without reviewing what's changed
- Make "consolidate all changes" commits without checking each feature
- Delete code without checking if it's used elsewhere
- Assume your changes are the only changes
- Overwrite files completely - merge changes instead

## Recovery Process

If a feature was accidentally removed:

1. **Find when it was removed:**
   ```bash
   git log --all --full-history -- components/Settings.tsx
   git log -p --all -S "onDragOver" -- components/Settings.tsx
   ```

2. **See what was there:**
   ```bash
   git show <commit-hash>:components/Settings.tsx | grep -A 20 "onDragOver
   ```

3. **Restore the feature:**
   ```bash
   git show <commit-hash>:components/Settings.tsx > Settings_old.tsx
   # Manually merge the feature back
   ```

## Current Status

✅ **Fixed**: Drag-and-drop logo upload has been restored
✅ **Process**: This workflow guide created to prevent future issues

## Going Forward

1. Always check `git status` before starting work
2. Review all changes before committing  
3. Use feature-specific commits when possible
4. Test that all features work before deploying
5. When in doubt, ask: "Did I preserve all existing features?"

