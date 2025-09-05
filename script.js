// 资源管理系统 JavaScript 功能
class ResourceManager {
    constructor() {
        this.categories = JSON.parse(localStorage.getItem('categories')) || [];
        this.resources = JSON.parse(localStorage.getItem('resources')) || [];
        this.recentAccess = JSON.parse(localStorage.getItem('recentAccess')) || [];
        this.searchHistory = JSON.parse(localStorage.getItem('searchHistory')) || [];
        this.tags = JSON.parse(localStorage.getItem('tags')) || [];
        this.currentCategory = null;
        this.currentEditingResourceId = null;
        this.currentEditingTagId = null;
        this.selectedTags = new Set(); // 当前选中的标签
        this.selectedResources = new Set(); // 批量选择的资源ID集合
        this.expandedResources = new Set(JSON.parse(localStorage.getItem('expandedResources')) || []); // 展开的资源ID集合
        this.searchIndex = new Map(); // 搜索索引
        this.searchTimeout = null; // 防抖定时器
        
        this.init();
    }

    init() {
        this.bindEvents();
        this.buildSearchIndex();
        this.renderCategories();
        this.renderTags();
        this.renderRecentAccess();
        this.loadSampleData();
    }

    // 绑定事件
    bindEvents() {
        // 分类管理
        document.getElementById('addCategoryBtn').addEventListener('click', () => this.showCategoryModal());
        document.getElementById('categoryForm').addEventListener('submit', (e) => this.saveCategory(e));
        document.getElementById('closeCategoryModal').addEventListener('click', () => this.hideCategoryModal());
        document.getElementById('cancelCategoryBtn').addEventListener('click', () => this.hideCategoryModal());

        // 资源管理
        document.getElementById('addResourceBtn').addEventListener('click', () => this.showResourceModal());
        document.getElementById('resourceForm').addEventListener('submit', (e) => this.saveResource(e));
        document.getElementById('closeResourceModal').addEventListener('click', () => this.hideResourceModal());
        document.getElementById('cancelResourceBtn').addEventListener('click', () => this.hideResourceModal());
        document.getElementById('addLinkBtn').addEventListener('click', () => this.addLinkInput());

        // 搜索功能 - 添加防抖
        document.getElementById('searchInput').addEventListener('input', (e) => this.debouncedSearch(e.target.value));
        document.getElementById('searchInput').addEventListener('focus', () => this.showSearchSuggestions());
        document.getElementById('searchInput').addEventListener('blur', () => this.hideSearchSuggestions());

        // 标签管理
        document.getElementById('manageTagsBtn').addEventListener('click', () => this.showTagsModal());
        document.getElementById('closeTagsModal').addEventListener('click', () => this.hideTagsModal());
        document.getElementById('closeTagsModalBtn').addEventListener('click', () => this.hideTagsModal());
        document.getElementById('createTagBtn').addEventListener('click', () => this.createTag());
        document.getElementById('resourceTagInput').addEventListener('keypress', (e) => this.handleResourceTagInput(e));
        document.getElementById('newTagName').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.createTag();
        });

        // 导入导出
        document.getElementById('importBtn').addEventListener('click', () => this.importData());
        document.getElementById('exportBtn').addEventListener('click', () => this.exportData());

        // 展开收起
        document.getElementById('expandAllBtn').addEventListener('click', () => this.expandAll());
        document.getElementById('collapseAllBtn').addEventListener('click', () => this.collapseAll());

        // 模态框关闭
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('modal')) {
                this.hideAllModals();
            }
        });
    }

    // 加载示例数据
    loadSampleData() {
        if (this.categories.length === 0) {
            this.categories = [
                { id: 1, name: '学习资源', description: '编程、课程等学习材料', icon: 'fas fa-book', createdAt: new Date().toISOString() },
                { id: 2, name: '工具软件', description: '开发工具和实用软件', icon: 'fas fa-tools', createdAt: new Date().toISOString() },
                { id: 3, name: '视频收藏', description: '教程视频和娱乐内容', icon: 'fas fa-video', createdAt: new Date().toISOString() }
            ];
            
            this.tags = [
                { id: 1, name: '重要', color: '#e74c3c', createdAt: new Date().toISOString() },
                { id: 2, name: '编程', color: '#3498db', createdAt: new Date().toISOString() },
                { id: 3, name: '学习', color: '#2ecc71', createdAt: new Date().toISOString() },
                { id: 4, name: '工具', color: '#f39c12', createdAt: new Date().toISOString() }
            ];
            
            this.resources = [
                {
                    id: 1, categoryId: 1, title: '地震学原理与应用课程', description: '系统学习地震学基础知识',
                    parentId: null, links: [{ url: 'https://example.com/course', type: 'video', title: '课程主页' }],
                    tags: [1, 3], createdAt: new Date().toISOString()
                },
                {
                    id: 2, categoryId: 1, title: '第一章：地震波基础', description: '地震波的传播原理',
                    parentId: 1, links: [{ url: 'https://example.com/chapter1', type: 'video', title: '视频讲解' }],
                    tags: [3], createdAt: new Date().toISOString()
                }
            ];
            
            this.saveData();
            this.renderCategories();
            this.renderTags();
        }
    }

    // 渲染分类列表
    renderCategories() {
        const categoryList = document.getElementById('categoryList');
        categoryList.innerHTML = '';

        this.categories.forEach(category => {
            const resourceCount = this.resources.filter(r => r.categoryId === category.id).length;
            const categoryElement = document.createElement('div');
            categoryElement.className = 'category-item';
            categoryElement.innerHTML = `
                <div class="category-info">
                    <i class="${category.icon} category-icon"></i>
                    <span class="category-name">${category.name}</span>
                    <span class="category-count">${resourceCount}</span>
                </div>
                <div class="category-actions">
                    <button class="category-action" onclick="resourceManager.editCategory(${category.id})" title="编辑">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="category-action" onclick="resourceManager.deleteCategory(${category.id})" title="删除">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            `;
            
            categoryElement.addEventListener('click', (e) => {
                if (!e.target.closest('.category-actions')) {
                    this.selectCategory(category.id);
                }
            });
            
            categoryList.appendChild(categoryElement);
        });
    }

    // 渲染标签列表
    renderTags() {
        const tagsList = document.getElementById('tagsList');
        tagsList.innerHTML = '';

        this.tags.forEach(tag => {
            const resourceCount = this.resources.filter(r => 
                r.tags && r.tags.includes(tag.id)
            ).length;
            
            const tagElement = document.createElement('div');
            tagElement.className = `tag-item ${this.selectedTags.has(tag.id) ? 'active' : ''}`;
            tagElement.style.backgroundColor = tag.color;
            tagElement.innerHTML = `
                <span>${tag.name}</span>
                <span class="tag-count">${resourceCount}</span>
            `;
            
            tagElement.addEventListener('click', () => this.toggleTag(tag.id));
            tagsList.appendChild(tagElement);
        });
    }

    // 切换标签选择
    toggleTag(tagId) {
        if (this.selectedTags.has(tagId)) {
            this.selectedTags.delete(tagId);
        } else {
            this.selectedTags.add(tagId);
        }
        
        this.renderTags();
        this.filterResourcesByTags();
    }

    // 按标签筛选资源
    filterResourcesByTags() {
        if (this.selectedTags.size === 0) {
            this.renderResources();
            return;
        }

        const filteredResources = this.resources.filter(resource => {
            if (!resource.tags) return false;
            return Array.from(this.selectedTags).every(tagId => 
                resource.tags.includes(tagId)
            );
        });

        // 更新面包屑
        const selectedTagNames = Array.from(this.selectedTags).map(tagId => {
            const tag = this.tags.find(t => t.id === tagId);
            return tag ? tag.name : '';
        }).filter(name => name);

        document.getElementById('breadcrumb').innerHTML = `
            <span class="breadcrumb-item">标签筛选</span>
            <span class="breadcrumb-item"> > </span>
            <span class="breadcrumb-item active">${selectedTagNames.join(', ')} (${filteredResources.length}个结果)</span>
        `;

        this.renderFilteredResources(filteredResources);
    }

    // 渲染筛选后的资源
    renderFilteredResources(resources) {
        const container = document.getElementById('resourceContainer');
        
        if (resources.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-filter"></i>
                    <h3>没有符合条件的资源</h3>
                    <p>尝试选择其他标签组合</p>
                </div>
            `;
        } else {
            const resourceTree = this.buildResourceTree(resources);
            container.innerHTML = `<ul class="resource-tree">${this.renderResourceTreeWithTags(resourceTree)}</ul>`;
        }
    }

    // 渲染带标签的资源树
    renderResourceTreeWithTags(resources, level = 0) {
        return resources.map(resource => {
            const hasChildren = resource.children && resource.children.length > 0;
            const linksHtml = resource.links ? resource.links.map(link => 
                `<a href="${link.url}" target="_blank" class="resource-link" onclick="resourceManager.trackAccess('${resource.title}', '${link.url}')">
                    <i class="fas fa-external-link-alt"></i> ${link.title || '链接'}
                </a>`
            ).join('') : '';
            
            const tagsHtml = resource.tags ? resource.tags.map(tagId => {
                const tag = this.tags.find(t => t.id === tagId);
                return tag ? `<span class="resource-tag" style="background-color: ${tag.color}">${tag.name}</span>` : '';
            }).filter(html => html).join('') : '';
            
            return `
                <li class="resource-item">
                    <div class="resource-content">
                        <div class="resource-info">
                            ${hasChildren ? `<button class="resource-toggle" onclick="this.classList.toggle('expanded'); this.parentElement.parentElement.parentElement.querySelector('.resource-children').style.display = this.classList.contains('expanded') ? 'block' : 'none'">
                                <i class="fas fa-chevron-right"></i>
                            </button>` : '<span style="width: 20px;"></span>'}
                            <div class="resource-details">
                                <div class="resource-title">${resource.title}</div>
                                ${resource.description ? `<div class="resource-description">${resource.description}</div>` : ''}
                                ${tagsHtml ? `<div class="resource-tags">${tagsHtml}</div>` : ''}
                                ${linksHtml ? `<div class="resource-links">${linksHtml}</div>` : ''}
                            </div>
                        </div>
                        <div class="resource-actions">
                            <button class="resource-action" onclick="resourceManager.copyResourceText('${resource.title}')" title="复制标题">
                                <i class="fas fa-copy"></i>
                            </button>
                            <button class="resource-action" onclick="resourceManager.editResource(${resource.id})" title="编辑">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="resource-action" onclick="resourceManager.deleteResource(${resource.id})" title="删除">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </div>
                    ${hasChildren ? `<ul class="resource-children" style="display: none;">${this.renderResourceTreeWithTags(resource.children, level + 1)}</ul>` : ''}
                </li>
            `;
        }).join('');
    }

    // 选择分类
    selectCategory(categoryId) {
        this.currentCategory = categoryId;
        
        // 更新UI状态
        document.querySelectorAll('.category-item').forEach(item => item.classList.remove('active'));
        event.currentTarget.classList.add('active');
        
        // 更新面包屑
        const category = this.categories.find(c => c.id === categoryId);
        document.getElementById('breadcrumb').innerHTML = `
            <span class="breadcrumb-item">资源管理</span>
            <span class="breadcrumb-item"> > </span>
            <span class="breadcrumb-item active">${category.name}</span>
        `;
        
        this.renderResources();
    }

    // 渲染资源列表
    renderResources() {
        const container = document.getElementById('resourceContainer');
        
        if (!this.currentCategory) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-folder-open"></i>
                    <h3>选择一个分类开始管理资源</h3>
                    <p>在左侧选择分类，或创建新的分类来组织您的资源</p>
                </div>
            `;
            return;
        }

        const categoryResources = this.resources.filter(r => r.categoryId === this.currentCategory);
        
        if (categoryResources.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-plus-circle"></i>
                    <h3>暂无资源</h3>
                    <p>点击"新增资源"按钮开始添加资源</p>
                </div>
            `;
            return;
        }

        const resourceTree = this.buildResourceTree(categoryResources);
        container.innerHTML = `<ul class="resource-tree">${this.renderResourceTree(resourceTree)}</ul>`;
    }

    // 构建资源树结构
    buildResourceTree(resources) {
        const tree = [];
        const resourceMap = {};
        
        // 创建资源映射
        resources.forEach(resource => {
            resourceMap[resource.id] = { ...resource, children: [] };
        });
        
        // 构建树结构
        resources.forEach(resource => {
            if (resource.parentId && resourceMap[resource.parentId]) {
                resourceMap[resource.parentId].children.push(resourceMap[resource.id]);
            } else {
                tree.push(resourceMap[resource.id]);
            }
        });
        
        return tree;
    }

    // 渲染资源树
    renderResourceTree(resources, level = 0) {
        return resources.map(resource => {
            const hasChildren = resource.children && resource.children.length > 0;
            const linksHtml = resource.links ? resource.links.map(link => 
                `<a href="${link.url}" target="_blank" class="resource-link" onclick="resourceManager.trackAccess(${JSON.stringify(resource.title)}, ${JSON.stringify(link.url)})">📎 ${link.title}</a>`
            ).join('') : '';
            const tagsHtml = this.renderResourceTags(resource);
            const isSelected = this.selectedResources.has(resource.id);
            const levelClass = level > 0 ? `resource-level-${Math.min(level, 3)}` : '';
            
            return `
                <div class="resource-item ${isSelected ? 'selected' : ''} ${levelClass}" data-resource-id="${resource.id}" data-level="${level}">
                    <input type="checkbox" class="resource-checkbox" 
                           ${isSelected ? 'checked' : ''}
                           onchange="resourceManager.toggleResourceSelection(${resource.id})">
                    <div class="resource-content">
                        <div class="resource-header">
                            ${hasChildren ? `<button class="expand-btn ${this.expandedResources.has(resource.id) ? 'expanded' : ''}" onclick="resourceManager.toggleExpand(${resource.id})" title="展开/收起">
                                <i class="fas fa-chevron-right"></i>
                            </button>` : '<span class="expand-placeholder"></span>'}
                            <h3 class="resource-title">${resource.title}</h3>
                            <div class="resource-actions">
                                <button onclick="resourceManager.showResourceModal(${resource.id})" title="编辑">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button onclick="resourceManager.deleteResource(${resource.id})" title="删除">
                                    <i class="fas fa-trash"></i>
                                </button>
                                <button onclick="resourceManager.copyResourceText(${JSON.stringify(resource.title)})" title="复制">
                                    <i class="fas fa-copy"></i>
                                </button>
                            </div>
                        </div>
                        ${resource.description ? `<p class="resource-description">${resource.description}</p>` : ''}
                        ${linksHtml ? `<div class="resource-links">${linksHtml}</div>` : ''}
                        ${tagsHtml ? `<div class="resource-tags-display">${tagsHtml}</div>` : ''}
                    </div>
                    ${hasChildren ? `<div class="resource-children ${this.expandedResources.has(resource.id) ? '' : 'collapsed'}" id="children-${resource.id}">${this.renderResourceTree(resource.children, level + 1)}</div>` : ''}
                </div>
            `;
        }).join('');
    }

    // 显示分类模态框
    showCategoryModal(categoryId = null) {
        const modal = document.getElementById('categoryModal');
        const title = document.getElementById('categoryModalTitle');
        const form = document.getElementById('categoryForm');
        
        if (categoryId) {
            const category = this.categories.find(c => c.id === categoryId);
            title.textContent = '编辑分类';
            document.getElementById('categoryName').value = category.name;
            document.getElementById('categoryDescription').value = category.description;
            document.getElementById('categoryIcon').value = category.icon;
            form.dataset.editId = categoryId;
        } else {
            title.textContent = '新增分类';
            form.reset();
            delete form.dataset.editId;
        }
        
        modal.classList.add('show');
    }

    // 隐藏分类模态框
    hideCategoryModal() {
        document.getElementById('categoryModal').classList.remove('show');
    }

    // 保存分类
    saveCategory(e) {
        e.preventDefault();
        const form = e.target;
        const formData = new FormData(form);
        
        const categoryData = {
            name: document.getElementById('categoryName').value,
            description: document.getElementById('categoryDescription').value,
            icon: document.getElementById('categoryIcon').value
        };
        
        if (form.dataset.editId) {
            // 编辑分类
            const categoryId = parseInt(form.dataset.editId);
            const categoryIndex = this.categories.findIndex(c => c.id === categoryId);
            this.categories[categoryIndex] = { ...this.categories[categoryIndex], ...categoryData };
        } else {
            // 新增分类
            const newCategory = {
                id: Date.now(),
                ...categoryData,
                createdAt: new Date().toISOString()
            };
            this.categories.push(newCategory);
        }
        
        this.saveData();
        this.buildSearchIndex(); // 重建搜索索引
        this.renderCategories();
        this.renderResources();
        this.hideCategoryModal();
    }

    // 编辑分类
    editCategory(categoryId) {
        this.showCategoryModal(categoryId);
    }

    // 删除分类
    deleteCategory(categoryId) {
        if (confirm('确定要删除这个分类吗？分类下的所有资源也将被删除。')) {
            this.categories = this.categories.filter(c => c.id !== categoryId);
            this.resources = this.resources.filter(r => r.categoryId !== categoryId);
            this.saveData();
            this.renderCategories();
            
            if (this.currentCategory === categoryId) {
                this.currentCategory = null;
                this.renderResources();
            }
        }
    }

    // 显示资源模态框
    showResourceModal(resourceId = null) {
        const modal = document.getElementById('resourceModal');
        const form = document.getElementById('resourceForm');
        const title = document.getElementById('resourceModalTitle');
        
        if (resourceId) {
            // 编辑模式
            const resource = this.resources.find(r => r.id === resourceId);
            title.textContent = '编辑资源';
            form.dataset.editId = resourceId;
            
            document.getElementById('resourceTitle').value = resource.title;
            document.getElementById('resourceDescription').value = resource.description;
            document.getElementById('resourceParent').value = resource.parentId || '';
            
            // 清空并重新添加链接
            const linksContainer = document.getElementById('linksContainer');
            linksContainer.innerHTML = '';
            resource.links.forEach(link => {
                this.addLinkInput(link);
            });
            
            // 清空并重新添加标签
            const resourceTagsContainer = document.getElementById('resourceTags');
            resourceTagsContainer.innerHTML = '';
            if (resource.tags) {
                resource.tags.forEach(tagId => {
                    const tag = this.tags.find(t => t.id === tagId);
                    if (tag) {
                        const tagElement = document.createElement('span');
                        tagElement.className = 'resource-tag';
                        tagElement.dataset.tagId = tag.id;
                        tagElement.style.backgroundColor = tag.color;
                        tagElement.innerHTML = `
                            ${tag.name}
                            <i class="fas fa-times" onclick="this.parentElement.remove()"></i>
                        `;
                        resourceTagsContainer.appendChild(tagElement);
                    }
                });
            }
        } else {
            // 新增模式
            title.textContent = '添加资源';
            form.reset();
            delete form.dataset.editId;
            
            // 清空链接容器
            document.getElementById('linksContainer').innerHTML = '';
            this.addLinkInput(); // 添加一个空的链接输入
            
            // 清空标签容器
            document.getElementById('resourceTags').innerHTML = '';
        }
        
        this.renderResourceParentOptions();
        this.renderAvailableTags(); // 渲染可用标签列表
        modal.classList.add('show');
    }

    // 隐藏资源模态框
    hideResourceModal() {
        document.getElementById('resourceModal').classList.remove('show');
    }

    // 渲染资源父级选项
    renderResourceParentOptions() {
        const select = document.getElementById('resourceParent');
        select.innerHTML = '<option value="">无（顶级资源）</option>';
        
        if (!this.currentCategory) return;
        
        const categoryResources = this.resources.filter(r => r.categoryId === this.currentCategory);
        categoryResources.forEach(resource => {
            const option = document.createElement('option');
            option.value = resource.id;
            option.textContent = resource.title;
            select.appendChild(option);
        });
    }


    // 添加链接输入框
    addLinkInput(url = '', type = 'link', title = '') {
        const container = document.getElementById('linksContainer');
        const linkGroup = document.createElement('div');
        linkGroup.className = 'link-input-group';
        linkGroup.innerHTML = `
            <input type="url" class="form-control link-url" placeholder="链接地址" value="${url}" required>
            <input type="text" class="form-control link-title" placeholder="链接标题" value="${title}">
            <select class="form-control link-type-select">
                <option value="link" ${type === 'link' ? 'selected' : ''}>🔗 链接</option>
                <option value="video" ${type === 'video' ? 'selected' : ''}>🎥 视频</option>
                <option value="image" ${type === 'image' ? 'selected' : ''}>🖼️ 图片</option>
                <option value="document" ${type === 'document' ? 'selected' : ''}>📄 文档</option>
                <option value="file" ${type === 'file' ? 'selected' : ''}>📁 文件</option>
            </select>
            <button type="button" class="remove-link-btn" onclick="this.parentElement.remove()">
                <i class="fas fa-trash"></i>
            </button>
        `;
        container.appendChild(linkGroup);
    }

    // 加载资源链接
    loadResourceLinks(links) {
        this.clearLinksContainer();
        links.forEach(link => {
            this.addLinkInput(link.url, link.type, link.title);
        });
    }

    // 清空链接容器
    clearLinksContainer() {
        document.getElementById('linksContainer').innerHTML = '';
    }

    // 保存资源
    saveResource(e) {
        e.preventDefault();
        const form = e.target;
        
        // 收集链接数据
        const linkGroups = document.querySelectorAll('.link-input-group');
        const links = Array.from(linkGroups).map(group => ({
            url: group.querySelector('.link-url').value,
            title: group.querySelector('.link-title').value,
            type: group.querySelector('.link-type-select').value
        })).filter(link => link.url);
        
        // 收集标签数据
        const resourceTagsContainer = document.getElementById('resourceTags');
        const tagElements = resourceTagsContainer.querySelectorAll('.resource-tag');
        const tags = Array.from(tagElements).map(tag => parseInt(tag.dataset.tagId));
        
        const resourceData = {
            categoryId: this.currentCategory,
            title: document.getElementById('resourceTitle').value,
            description: document.getElementById('resourceDescription').value,
            parentId: document.getElementById('resourceParent').value || null,
            links: links,
            tags: tags
        };
        
        if (form.dataset.editId) {
            // 编辑资源
            const resourceId = parseInt(form.dataset.editId);
            const resourceIndex = this.resources.findIndex(r => r.id === resourceId);
            this.resources[resourceIndex] = { ...this.resources[resourceIndex], ...resourceData };
        } else {
            // 新增资源
            const newResource = {
                id: Date.now(),
                ...resourceData,
                createdAt: new Date().toISOString()
            };
            this.resources.push(newResource);
        }
        
        this.saveData();
        this.renderResources();
        this.hideResourceModal();
    }

    // 编辑资源
    editResource(resourceId) {
        this.showResourceModal(resourceId);
    }

    // 删除资源
    deleteResource(resourceId) {
        if (confirm('确定要删除这个资源吗？')) {
            // 删除资源及其子资源
            const toDelete = [resourceId];
            let i = 0;
            while (i < toDelete.length) {
                const children = this.resources.filter(r => r.parentId === toDelete[i]);
                toDelete.push(...children.map(c => c.id));
                i++;
            }
            
            this.resources = this.resources.filter(r => !toDelete.includes(r.id));
            this.saveData();
            this.renderResources();
        }
    }

    // 复制资源文本
    copyResourceText(text) {
        navigator.clipboard.writeText(text).then(() => {
            this.showToast('已复制到剪贴板');
        });
    }

    // 记录访问
    trackAccess(title, url) {
        const access = { title, url, timestamp: new Date().toISOString() };
        this.recentAccess.unshift(access);
        this.recentAccess = this.recentAccess.slice(0, 10); // 保留最近10条
        localStorage.setItem('recentAccess', JSON.stringify(this.recentAccess));
        this.renderRecentAccess();
    }

    // 渲染最近访问
    renderRecentAccess() {
        const container = document.getElementById('recentList');
        if (this.recentAccess.length === 0) {
            container.innerHTML = '<div class="recent-item-text">暂无访问记录</div>';
            return;
        }
        
        container.innerHTML = this.recentAccess.map(item => `
            <div class="recent-item" onclick="window.open('${item.url}', '_blank')">
                <i class="fas fa-external-link-alt recent-item-icon"></i>
                <span class="recent-item-text">${item.title}</span>
            </div>
        `).join('');
    }

    // 建立搜索索引
    buildSearchIndex() {
        this.searchIndex.clear();
        
        // 为每个资源建立索引
        this.resources.forEach(resource => {
            const searchText = [
                resource.title,
                resource.description || '',
                ...(resource.links || []).map(link => link.title || link.url)
            ].join(' ').toLowerCase();
            
            // 分词索引
            const words = searchText.split(/\s+/).filter(word => word.length > 0);
            words.forEach(word => {
                if (!this.searchIndex.has(word)) {
                    this.searchIndex.set(word, new Set());
                }
                this.searchIndex.get(word).add(resource.id);
            });
        });
    }

    // 防抖搜索
    debouncedSearch(query) {
        clearTimeout(this.searchTimeout);
        this.searchTimeout = setTimeout(() => {
            this.searchResources(query);
        }, 300); // 300ms 防抖
    }

    // 搜索资源 - 优化版本
    searchResources(query) {
        if (!query.trim()) {
            this.renderResources();
            return;
        }

        // 添加到搜索历史
        this.addToSearchHistory(query);
        
        const searchTerms = query.toLowerCase().split(/\s+/).filter(term => term.length > 0);
        let matchedResourceIds = new Set();
        
        if (searchTerms.length === 0) {
            this.renderResources();
            return;
        }

        // 使用索引快速搜索
        searchTerms.forEach((term, index) => {
            const termMatches = new Set();
            
            // 精确匹配和前缀匹配
            for (const [indexedTerm, resourceIds] of this.searchIndex) {
                if (indexedTerm.includes(term)) {
                    resourceIds.forEach(id => termMatches.add(id));
                }
            }
            
            // 第一个搜索词初始化结果集，后续词取交集
            if (index === 0) {
                matchedResourceIds = termMatches;
            } else {
                matchedResourceIds = new Set([...matchedResourceIds].filter(id => termMatches.has(id)));
            }
        });

        // 获取匹配的资源
        const filteredResources = this.resources.filter(resource => 
            matchedResourceIds.has(resource.id)
        );
        
        // 渲染搜索结果
        this.renderSearchResults(filteredResources, query);
    }

    // 渲染搜索结果
    renderSearchResults(resources, query) {
        const container = document.getElementById('resourceContainer');
        
        if (resources.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-search"></i>
                    <h3>未找到相关资源</h3>
                    <p>尝试使用其他关键词搜索</p>
                    <div class="search-suggestions">
                        ${this.getSearchSuggestions(query)}
                    </div>
                </div>
            `;
        } else {
            // 更新面包屑
            document.getElementById('breadcrumb').innerHTML = `
                <span class="breadcrumb-item">搜索结果</span>
                <span class="breadcrumb-item"> > </span>
                <span class="breadcrumb-item active">"${query}" (${resources.length}个结果)</span>
            `;
            
            const resourceTree = this.buildResourceTree(resources);
            container.innerHTML = `<ul class="resource-tree">${this.renderResourceTreeWithHighlight(resourceTree, query)}</ul>`;
        }
    }

    // 渲染带高亮的资源树
    renderResourceTreeWithHighlight(resources, query, level = 0) {
        const highlightText = (text, query) => {
            if (!query || !text) return text;
            const regex = new RegExp(`(${query.split(/\s+/).join('|')})`, 'gi');
            return text.replace(regex, '<mark>$1</mark>');
        };

        return resources.map(resource => {
            const hasChildren = resource.children && resource.children.length > 0;
            const linksHtml = resource.links ? resource.links.map(link => 
                `<a href="${link.url}" target="_blank" class="resource-link" onclick="resourceManager.trackAccess('${resource.title}', '${link.url}')">
                    <i class="fas fa-external-link-alt"></i> ${highlightText(link.title || '链接', query)}
                </a>`
            ).join('') : '';
            
            return `
                <li class="resource-item">
                    <div class="resource-content">
                        <div class="resource-info">
                            ${hasChildren ? `<button class="resource-toggle" onclick="this.classList.toggle('expanded'); this.parentElement.parentElement.parentElement.querySelector('.resource-children').style.display = this.classList.contains('expanded') ? 'block' : 'none'">
                                <i class="fas fa-chevron-right"></i>
                            </button>` : '<span style="width: 20px;"></span>'}
                            <div class="resource-details">
                                <div class="resource-title">${highlightText(resource.title, query)}</div>
                                ${resource.description ? `<div class="resource-description">${highlightText(resource.description, query)}</div>` : ''}
                                ${linksHtml ? `<div class="resource-links">${linksHtml}</div>` : ''}
                            </div>
                        </div>
                        <div class="resource-actions">
                            <button class="resource-action" onclick="resourceManager.copyResourceText('${resource.title}')" title="复制标题">
                                <i class="fas fa-copy"></i>
                            </button>
                            <button class="resource-action" onclick="resourceManager.editResource(${resource.id})" title="编辑">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="resource-action" onclick="resourceManager.deleteResource(${resource.id})" title="删除">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </div>
                    ${hasChildren ? `<ul class="resource-children" style="display: none;">${this.renderResourceTreeWithHighlight(resource.children, query, level + 1)}</ul>` : ''}
                </li>
            `;
        }).join('');
    }

    // 添加到搜索历史
    addToSearchHistory(query) {
        const trimmedQuery = query.trim();
        if (trimmedQuery && !this.searchHistory.includes(trimmedQuery)) {
            this.searchHistory.unshift(trimmedQuery);
            this.searchHistory = this.searchHistory.slice(0, 10); // 保留最近10条
            localStorage.setItem('searchHistory', JSON.stringify(this.searchHistory));
        }
    }

    // 获取搜索建议
    getSearchSuggestions(query) {
        if (this.searchHistory.length === 0) return '';
        
        return `
            <h4>搜索历史：</h4>
            <div class="search-history">
                ${this.searchHistory.slice(0, 5).map(term => 
                    `<span class="search-history-item" onclick="document.getElementById('searchInput').value='${term}'; resourceManager.searchResources('${term}')">${term}</span>`
                ).join('')}
            </div>
        `;
    }

    // 显示搜索建议
    showSearchSuggestions() {
        // 这里可以添加搜索建议下拉框的逻辑
    }

    // 隐藏搜索建议
    hideSearchSuggestions() {
        // 这里可以添加隐藏搜索建议的逻辑
    }

    // 展开所有
    expandAll() {
        document.querySelectorAll('.resource-toggle').forEach(toggle => {
            toggle.classList.add('expanded');
            const children = toggle.closest('.resource-item').querySelector('.resource-children');
            if (children) children.style.display = 'block';
        });
    }

    // 收起所有
    collapseAll() {
        document.querySelectorAll('.resource-toggle').forEach(toggle => {
            toggle.classList.remove('expanded');
            const children = toggle.closest('.resource-item').querySelector('.resource-children');
            if (children) children.style.display = 'none';
        });
    }

    // 导出数据
    exportData() {
        const data = {
            categories: this.categories,
            resources: this.resources,
            exportDate: new Date().toISOString()
        };
        
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `资源管理_${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
        
        this.showToast('数据导出成功');
    }

    // 导入数据
    importData() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.onchange = (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    try {
                        const data = JSON.parse(e.target.result);
                        if (data.categories && data.resources) {
                            this.categories = data.categories;
                            this.resources = data.resources;
                            this.saveData();
                            this.renderCategories();
                            this.renderResources();
                            this.showToast('数据导入成功');
                        } else {
                            this.showToast('文件格式不正确', 'error');
                        }
                    } catch (error) {
                        this.showToast('文件解析失败', 'error');
                    }
                };
                reader.readAsText(file);
            }
        };
        input.click();
    }

    // 标签管理功能
    showTagsModal() {
        const modal = document.getElementById('tagsModal');
        this.renderExistingTags();
        modal.classList.add('show');
    }

    hideTagsModal() {
        document.getElementById('tagsModal').classList.remove('show');
        document.getElementById('newTagName').value = '';
        document.getElementById('newTagColor').value = '#c3809f';
    }

    createTag() {
        const name = document.getElementById('newTagName').value.trim();
        const color = document.getElementById('newTagColor').value;
        
        if (!name) {
            this.showToast('请输入标签名称', 'error');
            return;
        }
        
        // 检查是否已存在同名标签
        if (this.tags.some(tag => tag.name === name)) {
            this.showToast('标签名称已存在', 'error');
            return;
        }
        
        const newTag = {
            id: Date.now(),
            name: name,
            color: color,
            createdAt: new Date().toISOString()
        };
        
        this.tags.push(newTag);
        this.saveData();
        this.renderTags();
        this.renderExistingTags();
        this.showToast('标签创建成功');
        
        // 清空输入框
        document.getElementById('newTagName').value = '';
        document.getElementById('newTagColor').value = '#c3809f';
    }

    renderExistingTags() {
        const container = document.getElementById('existingTagsGrid');
        container.innerHTML = '';
        
        this.tags.forEach(tag => {
            const resourceCount = this.resources.filter(r => 
                r.tags && r.tags.includes(tag.id)
            ).length;
            
            const tagElement = document.createElement('div');
            tagElement.className = 'tag-management-item';
            tagElement.innerHTML = `
                <div class="tag-info">
                    <span class="tag-preview" style="background-color: ${tag.color}">${tag.name}</span>
                    <span>(${resourceCount}个资源)</span>
                </div>
                <div class="tag-actions">
                    <button class="tag-action" onclick="resourceManager.editTag(${tag.id})" title="编辑">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="tag-action" onclick="resourceManager.deleteTag(${tag.id})" title="删除">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            `;
            container.appendChild(tagElement);
        });
    }

    editTag(tagId) {
        const tag = this.tags.find(t => t.id === tagId);
        if (!tag) return;
        
        const newName = prompt('修改标签名称:', tag.name);
        if (newName && newName.trim() && newName !== tag.name) {
            // 检查新名称是否已存在
            if (this.tags.some(t => t.name === newName.trim() && t.id !== tagId)) {
                this.showToast('标签名称已存在', 'error');
                return;
            }
            
            tag.name = newName.trim();
            this.saveData();
            this.renderTags();
            this.renderExistingTags();
            this.showToast('标签修改成功');
        }
    }

    deleteTag(tagId) {
        const tag = this.tags.find(t => t.id === tagId);
        if (!tag) return;
        
        const resourceCount = this.resources.filter(r => 
            r.tags && r.tags.includes(tagId)
        ).length;
        
        const confirmMessage = resourceCount > 0 
            ? `确定要删除标签"${tag.name}"吗？这将影响${resourceCount}个资源。`
            : `确定要删除标签"${tag.name}"吗？`;
            
        if (confirm(confirmMessage)) {
            // 从所有资源中移除该标签
            this.resources.forEach(resource => {
                if (resource.tags) {
                    resource.tags = resource.tags.filter(id => id !== tagId);
                }
            });
            
            // 删除标签
            this.tags = this.tags.filter(t => t.id !== tagId);
            this.selectedTags.delete(tagId);
            
            this.saveData();
            this.buildSearchIndex();
            this.renderTags();
            this.renderExistingTags();
            this.renderResources();
            this.showToast('标签删除成功');
        }
    }


    // 渲染可用标签列表
    renderAvailableTags() {
        const availableTagsList = document.getElementById('availableTagsList');
        const resourceTagsContainer = document.getElementById('resourceTags');
        
        if (this.tags.length === 0) {
            availableTagsList.innerHTML = '<span class="no-tags">暂无可用标签</span>';
            return;
        }
        
        availableTagsList.innerHTML = this.tags.map(tag => {
            // 检查标签是否已经添加到资源
            const existingTag = resourceTagsContainer.querySelector(`[data-tag-id="${tag.id}"]`);
            const isDisabled = existingTag ? 'disabled' : '';
            
            return `
                <button class="available-tag ${isDisabled}" 
                        style="background-color: ${tag.color}" 
                        onclick="resourceManager.addTagFromList(${tag.id})" 
                        ${isDisabled ? 'disabled' : ''}>
                    ${tag.name}
                </button>
            `;
        }).join('');
    }

    // 从标签列表添加标签
    addTagFromList(tagId) {
        const tag = this.tags.find(t => t.id === tagId);
        if (!tag) return;
        
        // 检查标签是否已经添加
        const resourceTagsContainer = document.getElementById('resourceTags');
        const existingTag = resourceTagsContainer.querySelector(`[data-tag-id="${tagId}"]`);
        if (existingTag) {
            this.showToast('标签已存在', 'error');
            return;
        }
        
        // 添加标签到资源
        const tagElement = document.createElement('span');
        tagElement.className = 'resource-tag';
        tagElement.dataset.tagId = tagId;
        tagElement.style.backgroundColor = tag.color;
        tagElement.innerHTML = `
            ${tag.name}
            <i class="fas fa-times" onclick="this.parentElement.remove(); resourceManager.renderAvailableTags();"></i>
        `;
        
        resourceTagsContainer.appendChild(tagElement);
        
        // 重新渲染可用标签列表
        this.renderAvailableTags();
    }

    getRandomColor() {
        const colors = ['#e74c3c', '#3498db', '#2ecc71', '#f39c12', '#9b59b6', '#1abc9c', '#e67e22', '#34495e'];
        return colors[Math.floor(Math.random() * colors.length)];
    }

    // 处理资源标签输入
    handleResourceTagInput(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            const input = e.target;
            const tagName = input.value.trim();
            if (tagName) {
                this.addResourceTag(tagName);
                input.value = '';
            }
        }
    }

    // 添加资源标签
    addResourceTag(tagName) {
        // 查找现有标签
        let tag = this.tags.find(t => t.name.toLowerCase() === tagName.toLowerCase());
        
        // 如果标签不存在，创建新标签
        if (!tag) {
            tag = {
                id: Date.now(),
                name: tagName,
                color: this.getRandomColor(),
                createdAt: new Date().toISOString()
            };
            this.tags.push(tag);
            this.saveData();
            this.renderTags();
        }
        
        // 检查标签是否已经添加到资源
        const resourceTagsContainer = document.getElementById('resourceTags');
        const existingTag = resourceTagsContainer.querySelector(`[data-tag-id="${tag.id}"]`);
        if (existingTag) {
            this.showToast('标签已存在', 'error');
            return;
        }
        
        // 添加标签到资源
        const tagElement = document.createElement('span');
        tagElement.className = 'resource-tag';
        tagElement.dataset.tagId = tag.id;
        tagElement.style.backgroundColor = tag.color;
        tagElement.innerHTML = `
            ${tag.name}
            <i class="fas fa-times" onclick="this.parentElement.remove(); resourceManager.renderAvailableTags();"></i>
        `;
        
        resourceTagsContainer.appendChild(tagElement);
        
        // 重新渲染可用标签列表
        this.renderAvailableTags();
    }

    // 渲染资源标签
    renderResourceTags(resource) {
        if (!resource.tags || resource.tags.length === 0) {
            return '';
        }
        
        return resource.tags.map(tagId => {
            const tag = this.tags.find(t => t.id === tagId);
            if (!tag) return '';
            return `<span class="resource-tag" style="background-color: ${tag.color}">${tag.name}</span>`;
        }).join('');
    }

    // 渲染可用标签列表
    renderAvailableTags() {
        const availableTagsList = document.getElementById('availableTagsList');
        const resourceTagsContainer = document.getElementById('resourceTags');
        
        if (this.tags.length === 0) {
            availableTagsList.innerHTML = '<span class="no-tags">暂无可用标签</span>';
            return;
        }
        
        availableTagsList.innerHTML = this.tags.map(tag => {
            // 检查标签是否已经添加到资源
            const existingTag = resourceTagsContainer.querySelector(`[data-tag-id="${tag.id}"]`);
            const isDisabled = existingTag ? 'disabled' : '';
            
            return `
                <button class="available-tag ${isDisabled}" 
                        style="background-color: ${tag.color}" 
                        onclick="resourceManager.addTagFromList(${tag.id})" 
                        ${isDisabled ? 'disabled' : ''}>
                    ${tag.name}
                </button>
            `;
        }).join('');
    }

    // 从标签列表添加标签
    addTagFromList(tagId) {
        const tag = this.tags.find(t => t.id === tagId);
        if (!tag) return;
        
        // 检查标签是否已经添加
        const resourceTagsContainer = document.getElementById('resourceTags');
        const existingTag = resourceTagsContainer.querySelector(`[data-tag-id="${tagId}"]`);
        if (existingTag) {
            this.showToast('标签已存在', 'error');
            return;
        }
        
        // 添加标签到资源
        const tagElement = document.createElement('span');
        tagElement.className = 'resource-tag';
        tagElement.dataset.tagId = tagId;
        tagElement.style.backgroundColor = tag.color;
        tagElement.innerHTML = `
            ${tag.name}
            <i class="fas fa-times" onclick="this.parentElement.remove(); resourceManager.renderAvailableTags();"></i>
        `;
        
        resourceTagsContainer.appendChild(tagElement);
        
        // 重新渲染可用标签列表
        this.renderAvailableTags();
    }

    // 批量操作功能
    toggleResourceSelection(resourceId) {
        if (this.selectedResources.has(resourceId)) {
            this.selectedResources.delete(resourceId);
        } else {
            this.selectedResources.add(resourceId);
        }
        this.updateBatchToolbar();
        this.renderResources();
    }

    selectAll() {
        const visibleResources = this.getVisibleResources();
        visibleResources.forEach(resource => {
            this.selectedResources.add(resource.id);
        });
        this.updateBatchToolbar();
        this.renderResources();
    }

    clearSelection() {
        this.selectedResources.clear();
        this.updateBatchToolbar();
        this.renderResources();
    }

    updateBatchToolbar() {
        const toolbar = document.getElementById('batchToolbar');
        const countElement = document.getElementById('selectedCount');
        const count = this.selectedResources.size;
        
        if (count > 0) {
            toolbar.style.display = 'flex';
            countElement.textContent = count;
        } else {
            toolbar.style.display = 'none';
        }
    }

    getVisibleResources() {
        let resources = this.currentCategory ? 
            this.resources.filter(r => r.categoryId === this.currentCategory) : 
            this.resources;
        
        // 应用标签筛选
        if (this.selectedTags.size > 0) {
            resources = resources.filter(resource => {
                if (!resource.tags || resource.tags.length === 0) return false;
                return Array.from(this.selectedTags).every(tagId => 
                    resource.tags.includes(tagId)
                );
            });
        }
        
        return resources;
    }

    batchDelete() {
        if (this.selectedResources.size === 0) {
            this.showToast('请先选择要删除的资源', 'error');
            return;
        }
        
        const count = this.selectedResources.size;
        if (confirm(`确定要删除选中的 ${count} 个资源吗？此操作不可撤销。`)) {
            this.selectedResources.forEach(resourceId => {
                this.resources = this.resources.filter(r => r.id !== resourceId);
            });
            
            this.selectedResources.clear();
            this.saveData();
            this.updateBatchToolbar();
            this.renderResources();
            this.showToast(`成功删除 ${count} 个资源`);
        }
    }

    showBatchMoveModal() {
        if (this.selectedResources.size === 0) {
            this.showToast('请先选择要移动的资源', 'error');
            return;
        }
        
        const modal = document.getElementById('batchMoveModal');
        const categorySelect = document.getElementById('batchMoveCategory');
        
        // 填充分类选项
        categorySelect.innerHTML = '<option value="">选择分类</option>' + 
            this.categories.map(cat => 
                `<option value="${cat.id}">${cat.name}</option>`
            ).join('');
        
        modal.classList.add('show');
    }

    updateBatchMoveParents() {
        const categoryId = document.getElementById('batchMoveCategory').value;
        const parentSelect = document.getElementById('batchMoveParent');
        
        if (!categoryId) {
            parentSelect.innerHTML = '<option value="">无（作为顶级资源）</option>';
            return;
        }
        
        const categoryResources = this.resources.filter(r => 
            r.categoryId === parseInt(categoryId) && 
            !this.selectedResources.has(r.id)
        );
        
        parentSelect.innerHTML = '<option value="">无（作为顶级资源）</option>' + 
            categoryResources.map(resource => 
                `<option value="${resource.id}">${resource.title}</option>`
            ).join('');
    }

    executeBatchMove() {
        const categoryId = document.getElementById('batchMoveCategory').value;
        const parentId = document.getElementById('batchMoveParent').value;
        
        if (!categoryId) {
            this.showToast('请选择目标分类', 'error');
            return;
        }
        
        const count = this.selectedResources.size;
        this.selectedResources.forEach(resourceId => {
            const resource = this.resources.find(r => r.id === resourceId);
            if (resource) {
                resource.categoryId = parseInt(categoryId);
                resource.parentId = parentId ? parseInt(parentId) : null;
            }
        });
        
        this.selectedResources.clear();
        this.saveData();
        this.updateBatchToolbar();
        this.renderResources();
        this.hideAllModals();
        this.showToast(`成功移动 ${count} 个资源`);
    }

    // 展开/收起功能
    toggleExpand(resourceId) {
        const childrenContainer = document.getElementById(`children-${resourceId}`);
        const expandBtn = document.querySelector(`[onclick="resourceManager.toggleExpand(${resourceId})"]`);
        
        if (this.expandedResources.has(resourceId)) {
            // 收起
            this.expandedResources.delete(resourceId);
            if (childrenContainer) {
                childrenContainer.classList.add('collapsed');
            }
            if (expandBtn) {
                expandBtn.classList.remove('expanded');
            }
        } else {
            // 展开
            this.expandedResources.add(resourceId);
            if (childrenContainer) {
                childrenContainer.classList.remove('collapsed');
            }
            if (expandBtn) {
                expandBtn.classList.add('expanded');
            }
        }
        
        // 保存展开状态
        localStorage.setItem('expandedResources', JSON.stringify(Array.from(this.expandedResources)));
    }

    // 全部展开
    expandAll() {
        const allResourcesWithChildren = this.getAllResourcesWithChildren();
        console.log('找到的有子资源的资源:', allResourcesWithChildren);
        
        allResourcesWithChildren.forEach(resourceId => {
            this.expandedResources.add(resourceId);
            // 直接操作DOM
            const childrenContainer = document.getElementById(`children-${resourceId}`);
            const expandBtn = document.querySelector(`[onclick="resourceManager.toggleExpand(${resourceId})"]`);
            
            if (childrenContainer) {
                childrenContainer.classList.remove('collapsed');
            }
            if (expandBtn) {
                expandBtn.classList.add('expanded');
            }
        });
        
        localStorage.setItem('expandedResources', JSON.stringify(Array.from(this.expandedResources)));
        this.showToast(`展开了 ${allResourcesWithChildren.length} 个资源`);
    }

    // 全部收起
    collapseAll() {
        const collapsedCount = this.expandedResources.size;
        
        this.expandedResources.forEach(resourceId => {
            // 直接操作DOM
            const childrenContainer = document.getElementById(`children-${resourceId}`);
            const expandBtn = document.querySelector(`[onclick="resourceManager.toggleExpand(${resourceId})"]`);
            
            if (childrenContainer) {
                childrenContainer.classList.add('collapsed');
            }
            if (expandBtn) {
                expandBtn.classList.remove('expanded');
            }
        });
        
        this.expandedResources.clear();
        localStorage.setItem('expandedResources', JSON.stringify([]));
        this.showToast(`收起了 ${collapsedCount} 个资源`);
    }

    // 获取所有有子资源的资源ID
    getAllResourcesWithChildren() {
        const resourcesWithChildren = [];
        
        const checkResource = (resource) => {
            if (resource.children && resource.children.length > 0) {
                resourcesWithChildren.push(resource.id);
                resource.children.forEach(child => checkResource(child));
            }
        };
        
        // 获取当前可见的资源树
        let visibleResources = this.currentCategory ? 
            this.resources.filter(r => r.categoryId === this.currentCategory) : 
            this.resources;
        
        // 应用标签筛选
        if (this.selectedTags.size > 0) {
            visibleResources = visibleResources.filter(resource => {
                if (!resource.tags || resource.tags.length === 0) return false;
                return Array.from(this.selectedTags).every(tagId => 
                    resource.tags.includes(tagId)
                );
            });
        }
        
        const tree = this.buildResourceTree(visibleResources);
        tree.forEach(treeResource => checkResource(treeResource));
        
        return resourcesWithChildren;
    }


    // 回到顶部
    scrollToTop() {
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
        this.showToast('已回到顶部', 'success');
    }

    // 保存数据到本地存储
    saveData() {
        localStorage.setItem('categories', JSON.stringify(this.categories));
        localStorage.setItem('resources', JSON.stringify(this.resources));
        localStorage.setItem('tags', JSON.stringify(this.tags));
    }

    // 隐藏所有模态框
    hideAllModals() {
        document.querySelectorAll('.modal').forEach(modal => {
            modal.classList.remove('show');
        });
    }

    // 显示提示消息
    showToast(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        toast.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${type === 'success' ? 'var(--accent-mint)' : '#dc3545'};
            color: white;
            padding: 12px 20px;
            border-radius: 6px;
            z-index: 10000;
            animation: slideIn 0.3s ease-out;
        `;
        
        document.body.appendChild(toast);
        setTimeout(() => {
            toast.style.animation = 'slideOut 0.3s ease-out';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }
}

// 初始化应用
const resourceManager = new ResourceManager();

// 添加CSS动画
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);
