import {DataSchema} from '@src/Model/API/Schema/Data/DataSchema';
import {VersionMetadata} from '@src/Model/API/Schema/VersionMetadata';
import {VersionModMetadata} from '@src/Model/API/Schema/VersionModMetadata';
import {Building} from '@src/Model/Data/Entities/Building';
import {Item} from '@src/Model/Data/Entities/Item';
import {Material} from '@src/Model/Data/Entities/Material';
import {ItemAmount} from '@src/Model/Data/Entities/Parts/ItemAmount';
import {Recipe} from '@src/Model/Data/Entities/Recipe';
import {Schematic} from '@src/Model/Data/Entities/Schematic';

export class Data
{

	public readonly items: Item[];
	public readonly schematics: Schematic[];
	public readonly recipes: Recipe[];
	public readonly buildings: Building[];
	public readonly materials: Material[];
	public readonly resources: string[];
	public readonly worldLimits: Record<string, number> | null;
	public readonly mapId: string | null;
	public readonly mapPhotoId: string | null;
	public readonly worldNodesPath: string | null;
	public readonly collectiblesPath: string | null;
	public readonly mods: readonly VersionModMetadata[];

	private readonly itemMap: Map<string, Item>;
	private readonly schematicMap: Map<string, Schematic>;
	private readonly recipeMap: Map<string, Recipe>;
	private readonly buildingMap: Map<string, Building>;
	private readonly materialMap: Map<string, Material>;
	private readonly buildingRecipeMap: Map<string, Recipe>;
	private readonly modNames: Map<string, string>;

	private recipesByProduct: Map<string, Recipe[]> | null = null;
	private recipesByIngredient: Map<string, Recipe[]> | null = null;
	private buildingsByCostItem: Map<string, Building[]> | null = null;
	private schematicsByCostItem: Map<string, Schematic[]> | null = null;
	private schematicsByUnlockedRecipe: Map<string, Schematic[]> | null = null;
	private recipesByBuilding: Map<string, Recipe[]> | null = null;
	private buildingsByBuildRecipe: Map<string, Building> | null = null;

	public constructor(schema: DataSchema, metadata?: VersionMetadata, fallbackWorldLimits: Record<string, number> | null = null)
	{
		this.worldLimits = metadata?.world?.limits ?? fallbackWorldLimits;
		this.mapId = metadata?.map ?? null;
		this.mapPhotoId = metadata?.mapPhoto ?? null;
		this.worldNodesPath = metadata?.worldNodes ?? null;
		this.collectiblesPath = metadata?.collectibles ?? null;
		this.mods = metadata?.mods ?? [];
		this.modNames = new Map(this.mods.map(mod => [mod.id, mod.name]));

		this.items = Object.values(schema.items).map(s => new Item(s));
		this.itemMap = new Map(this.items.map(i => [i.className, i]));

		this.materials = Object.values(schema.materials).map(s => new Material(s, this.itemMap));
		this.materialMap = new Map(this.materials.map(m => [m.className, m]));
		this.buildings = Object.values(schema.buildings).map(s => new Building(s, this.itemMap));
		this.buildingMap = new Map(this.buildings.map(b => [b.className, b]));

		this.recipes = Object.values(schema.recipes).map(s => new Recipe(s, this.itemMap, this.buildingMap));
		this.recipeMap = new Map(this.recipes.map(r => [r.className, r]));

		// Build-gun recipes produce buildings, not items, so their hydrated products are useless: index them from the schema instead.
		this.buildingRecipeMap = new Map();
		Object.values(schema.recipes).forEach(s => {
			if (!s.inBuildGun) {
				return;
			}
			s.products.forEach(p => {
				if (this.buildingMap.has(p.item) && !this.buildingRecipeMap.has(p.item)) {
					this.buildingRecipeMap.set(p.item, this.recipeMap.get(s.className)!);
				}
			});
		});

		// Schematics reference each other: the shared map is filled on the next line, and the lazy getters only read it later.
		this.schematicMap = new Map<string, Schematic>();
		this.schematics = Object.values(schema.schematics).map(s => new Schematic(s, this.itemMap, this.recipeMap, this.schematicMap));
		this.schematics.forEach(s => this.schematicMap.set(s.className, s));

		this.resources = schema.resources;
	}

	public modName(modId: string | null): string | null
	{
		return modId !== null ? this.modNames.get(modId) ?? null : null;
	}

	public modOf(className: string | null): string | null
	{
		if (className === null || this.mods.length === 0) {
			return null;
		}
		const entity = this.itemMap.get(className) ?? this.buildingMap.get(className)
			?? this.recipeMap.get(className) ?? this.schematicMap.get(className);
		return entity?.mod ?? null;
	}

	public getAutomatableItems(): Item[]
	{
		const classNames = new Set<string>();

		this.recipes.forEach(recipe => {
			if (recipe.inBuildGun || recipe.producedIn.length === 0) {
				return;
			}
			recipe.products.forEach(({item}) => classNames.add(item.className));
		});

		this.buildings.forEach(building => {
			building.fuel.forEach(fuel => {
				if (fuel.byproduct) {
					classNames.add(fuel.byproduct.className);
				}
			});
		});

		return this.items.filter(item => classNames.has(item.className));
	}

	public searchItemByClassName(className: string): Item|undefined
	{
		return this.itemMap.get(className);
	}

	public getItemByClassName(className: string): Item
	{
		const item = this.searchItemByClassName(className);
		if (!item) {
			throw new Error(`Item ${className} not found`);
		}
		return item;
	}

	public searchSchematicByClassName(className: string): Schematic|undefined
	{
		return this.schematicMap.get(className);
	}

	public getSchematicByClassName(className: string): Schematic
	{
		const schematic = this.searchSchematicByClassName(className);
		if (!schematic) {
			throw new Error(`Schematic ${className} not found`);
		}
		return schematic;
	}

	public searchRecipeByClassName(className: string): Recipe|undefined
	{
		return this.recipeMap.get(className);
	}

	public getRecipeByClassName(className: string): Recipe
	{
		const recipe = this.searchRecipeByClassName(className);
		if (!recipe) {
			throw new Error(`Recipe ${className} not found`);
		}
		return recipe;
	}

	public searchBuildingByClassName(className: string): Building|undefined
	{
		return this.buildingMap.get(className);
	}

	public getBuildingByClassName(className: string): Building
	{
		const building = this.searchBuildingByClassName(className);
		if (!building) {
			throw new Error(`Building ${className} not found`);
		}
		return building;
	}

	public iconForClassName(className: string): string | null
	{
		return this.searchItemByClassName(className)?.icon
			?? this.searchBuildingByClassName(className)?.icon
			?? null;
	}

	public searchMaterialByClassName(className: string): Material|undefined
	{
		return this.materialMap.get(className);
	}

	public getMaterialByClassName(className: string): Material
	{
		const material = this.searchMaterialByClassName(className);
		if (!material) {
			throw new Error(`Material ${className} not found`);
		}
		return material;
	}

	public getRecipesForMachines(): Recipe[]
	{
		return this.recipes.filter(r => r.producedIn.length > 0);
	}

	public getProductionMachines(): Building[]
	{
		const classNames = new Set<string>();
		this.recipes.forEach(recipe => recipe.producedIn.forEach(building => classNames.add(building.className)));
		return this.buildings
			.filter(building => classNames.has(building.className))
			.sort((a, b) => a.name.localeCompare(b.name));
	}

	public searchBuildRecipeForBuilding(buildingClassName: string): Recipe|undefined
	{
		return this.buildingRecipeMap.get(buildingClassName);
	}

	/** Geothermal has no fuel and is excluded. */
	public getPowerGenerators(): Building[]
	{
		return this.buildings.filter(b => b.powerProduction > 0 && b.fuel.length > 0);
	}

	public getRecipesProducingItem(className: string): Recipe[]
	{
		this.recipesByProduct ??= this.buildRecipeItemIndex(recipe => recipe.products);
		return this.recipesByProduct.get(className) ?? [];
	}

	public getRecipesUsingItem(className: string): Recipe[]
	{
		this.recipesByIngredient ??= this.buildRecipeItemIndex(recipe => recipe.ingredients);
		return this.recipesByIngredient.get(className) ?? [];
	}

	public getBuildingsCostingItem(className: string): Building[]
	{
		if (this.buildingsByCostItem === null) {
			const index = new Map<string, Building[]>();
			this.buildings.forEach(building => {
				this.searchBuildRecipeForBuilding(building.className)?.ingredients.forEach(({item}) => {
					if (!item) return;
					this.addToIndex(index, item.className, building);
				});
			});
			this.buildingsByCostItem = index;
		}
		return this.buildingsByCostItem.get(className) ?? [];
	}

	public getSchematicsCostingItem(className: string): Schematic[]
	{
		if (this.schematicsByCostItem === null) {
			const index = new Map<string, Schematic[]>();
			this.schematics.forEach(schematic => {
				schematic.cost.forEach(({item}) => {
					if (!item) return;
					this.addToIndex(index, item.className, schematic);
				});
			});
			this.schematicsByCostItem = index;
		}
		return this.schematicsByCostItem.get(className) ?? [];
	}

	public getSchematicsUnlockingRecipe(recipeClassName: string): Schematic[]
	{
		if (this.schematicsByUnlockedRecipe === null) {
			const index = new Map<string, Schematic[]>();
			this.schematics.forEach(schematic => {
				schematic.unlock.recipes.forEach(recipe => {
					if (!recipe) return;
					this.addToIndex(index, recipe.className, schematic);
				});
			});
			this.schematicsByUnlockedRecipe = index;
		}
		return this.schematicsByUnlockedRecipe.get(recipeClassName) ?? [];
	}

	public getSchematicsUnlockingBuilding(buildingClassName: string): Schematic[]
	{
		const recipe = this.searchBuildRecipeForBuilding(buildingClassName);
		return recipe ? this.getSchematicsUnlockingRecipe(recipe.className) : [];
	}

	public getRecipesForBuilding(buildingClassName: string): Recipe[]
	{
		if (this.recipesByBuilding === null) {
			const index = new Map<string, Recipe[]>();
			this.recipes.forEach(recipe => {
				recipe.producedIn.forEach(building => {
					if (!building) return;
					this.addToIndex(index, building.className, recipe);
				});
			});
			this.recipesByBuilding = index;
		}
		return this.recipesByBuilding.get(buildingClassName) ?? [];
	}

	public searchBuildingForBuildRecipe(recipeClassName: string): Building|undefined
	{
		if (this.buildingsByBuildRecipe === null) {
			const index = new Map<string, Building>();
			this.buildingRecipeMap.forEach((recipe, buildingClassName) => {
				const building = this.buildingMap.get(buildingClassName);
				if (building) {
					index.set(recipe.className, building);
				}
			});
			this.buildingsByBuildRecipe = index;
		}
		return this.buildingsByBuildRecipe.get(recipeClassName);
	}

	private buildRecipeItemIndex(amountsOf: (recipe: Recipe) => ItemAmount[]): Map<string, Recipe[]>
	{
		const index = new Map<string, Recipe[]>();
		this.recipes.forEach(recipe => {
			if (recipe.inBuildGun) return;
			amountsOf(recipe).forEach(({item}) => this.addToIndex(index, item.className, recipe));
		});
		return index;
	}

	private addToIndex<T>(index: Map<string, T[]>, key: string, value: T): void
	{
		const list = index.get(key);
		if (list === undefined) {
			index.set(key, [value]);
		} else if (!list.includes(value)) {
			list.push(value);
		}
	}

}
