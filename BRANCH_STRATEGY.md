# Git Branch Strategy

## ✅ Recommended Branching Model

Based on your `.cursorrules`:

### **Main Branches**

1. **`main`** (protected)
   - Production-ready code
   - Always deployable
   - Never commit directly - use PRs or feature branches

2. **`develop`** (optional)
   - Integration branch for features
   - Created when you need a staging environment
   - Merged to `main` for releases

### **Supporting Branches**

3. **`feature/*`** - New features
   ```bash
   git checkout -b feature/database-migration
   git checkout -b feature/user-authentication
   ```

4. **`fix/*`** - Bug fixes
   ```bash
   git checkout -b fix/file-upload-issue
   git checkout -b fix/logo-drag-drop
   ```

5. **`release/vX.Y.Z`** - Release branches
   ```bash
   git checkout -b release/v1.2.0
   ```

## 🧹 Cleanup: Removed Old Branches

Deleted these stale branches (they were 24 commits behind main):
- ❌ `2025-10-31-e3km-1cZWZ`
- ❌ `2025-10-31-pbth-cUvyt`
- ❌ `2025-11-02-gt57-XuK5a`
- ❌ `2025-11-02-ye0x-G5MPu`

**Reason**: These were date-based branches from different agent sessions. All work has been merged to `main`.

## 🎯 Current Branch: `main`

All active development is on `main`. This is fine for a single-developer project.

**If you need feature branches in the future:**
```bash
# Create feature branch
git checkout -b feature/new-feature-name

# Work on feature
# ... make changes ...

# Merge back to main
git checkout main
git merge feature/new-feature-name

# Delete feature branch
git branch -d feature/new-feature-name
```

## 📝 Branch Naming Best Practices

✅ **Good:**
- `feature/database-integration`
- `fix/login-bug`
- `release/v1.2.0`

❌ **Avoid:**
- Date-based names (`2025-10-31-*`)
- Random strings (`e3km-1cZWZ`)
- Generic names (`test`, `temp`, `fix2`)

## 🔄 Workflow

For most work, you can use `main` directly:

```bash
# Make changes
# ... edit files ...

# Commit
git add .
git commit -m "feat: description"

# Deploy
vercel --prod
```

For larger features or experiments:
```bash
# Create feature branch
git checkout -b feature/experiment

# Work and test
# ... changes ...

# Merge to main when ready
git checkout main
git merge feature/experiment
git branch -d feature/experiment
```
