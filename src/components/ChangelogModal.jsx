import React, { useState, useEffect } from 'react';
import { X, Sparkles } from 'lucide-react';

const APP_VERSION = '1.0.4';

const CHANGELOG = [
  {
    version: '1.0.4',
    date: 'August 2026',
    changes: [
	  'Pluralization formatting fix - Fixed a bug where items were being pluralized unnecessarily',
      'Weight to Cups fix - Fixed a bug where pounds and ounces were being listed as cups',
	  'Action icons relocation - Moved the action icons from beside the exit button to under the recipe title',
      'Recipe wrap - Added forced wrapping of recipe text to make them easier to read',
	  'Monthly mealplanner fix - Fixed a bug where the monthly view only showed the current week',
      'View mode persists - Fixed a bug where the back button in the recipes from the weekly/monthly view would always revert back to weekly view instead of returning to the view it previously was',
	  '+Takeout - added a button for takeout',
      'Print size - increased the text size of the printed mealplanner',
	  'Android - created an android app, app can be updated by clicking the download again and running it as an update. Sorry Apple requires a yearly subscription',
      'Android download - added a download button for android devices on the webpage',
	  'Share without login - updated the share feature to not require a login and instead shows the recipe as a static page',
      'Background scroll lock - added a force lock to stop the page scrolling in the background of other items',
	]
  },  

  {
    version: '1.0.3',
    date: 'August 2026',
    changes: [
	  '1/8 Teaspoon fix - fixed a bug where 1/8 teaspoon showed as 0.1 teaspoon instead, standardized 1/8 teaspoon to still show and any size under that to be listed as just a pinch',
      'Recipe images - add the feature to add images to your recipes that show on the recipe cards',
    ]
  },  
  {
    version: '1.0.2',
    date: 'August 2026',
    changes: [
	  'Scaling conversion - Setup forced conversion to avoid decimals, any 1/8 measurement will instead show next size down',
      'Meal Planner style update - Meal planner now shows vertical styling for the week',
      'Meal Planner print - Print option added for Meal Planner to print either week or month view',
      'Meal Planner +Leftovers - add a leftovers button to meal planner',
      'Meal Planner Recipe view - recipes titles are clickable to pull up recipe card, touch target increased to be easier to click',
      'Recipe Share - updated the url generation to use a permanent url using the users id and recipes id, recipe changes will still reflect in permanent url',
      'Personal Notes Save - add explicit save button to the personal notes and removed the auto-save',
    ]
  },
  {
    version: '1.0.1',
    date: 'August 2026',
    changes: [
	  'Base44 Port out',
      'Dark mode support - Allows device to be set to darkmode',
      'Cook time display on recipe cards - Shows estimated time',
      'Recipe scaling (½×, 1×, 2×, 3×)',
      'Meal planner with week and month views - Meal planner for planning meals weekly/monthly, meals can be added by clicking meal planner button on recipe card',
      'Cook mode with step-by-step timers - Provides a large print cooking mode screen as an alternative to the current cook mode, press the chefs hat to activate',
      'Star ratings, personal notes, and dietary tags - Found inside the recipe cards, allows for ratings, personal notes on minor recipe changes, and tags for dietary needs, also contains a Last Made button so you can track the frequency of the meal',
      'Recipe collections for organizing - Collections for organizing recipes into groups i.e. Holiday meals, quick meals, etc.',
      'Surprise Me random recipe picker - Randomiser for meal selection, allows for a category to be chosen to narrow randomness',
      'Fullscreen mode with pinch zoom - Update to the fullscreen mode',
	  'Share - share button in recipe cards that allows for sharing of recipes to people who do not use the app',
	  'Feedback - Feedback button for suggestions and feedback on the app',
      'Shopping list with meal planner integration - Integration between the shopping list and the added meal planner, once meals are added to the meal planner the Get Shopping List button will add all recipe ingredients to the shopping list',
    ]
  },
  {
    version: '1.0.0',
    date: 'July 2026',
    changes: [
      'Initial release',
      'Recipe management (add, edit, delete)',
      'Share cookbooks with others',
      'AI-powered recipe extraction from URLs, images, and files',
      'Browse shared cookbooks',
      'Print recipes',
    ]
  }
];

export default function ChangelogModal({ onClose }) {
  const [showAll, setShowAll] = useState(false);

  // Show only latest version by default
  const displayedChanges = showAll ? CHANGELOG : [CHANGELOG[0]];

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg max-w-lg w-full max-h-[80vh] flex flex-col overflow-hidden">
        <div className="flex justify-between items-center p-6 pb-4 border-b dark:border-gray-700 flex-shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="text-yellow-500" size={20} />
            <div>
              <h2 className="text-xl font-bold text-gray-800 dark:text-white">What's New</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">Version {APP_VERSION}</p>
            </div>
          </div>
          <button onClick={onClose}><X className="text-gray-500 dark:text-gray-400" size={20} /></button>
        </div>
        <div className="overflow-y-auto flex-1 p-6 space-y-6">
          {displayedChanges.map((release, i) => (
            <div key={i}>
              <div className="flex items-center gap-2 mb-3">
                <span className="bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 text-xs font-medium px-2 py-0.5 rounded">
                  v{release.version}
                </span>
                <span className="text-xs text-gray-400">{release.date}</span>
              </div>
              <ul className="space-y-2">
                {release.changes.map((change, j) => (
                  <li key={j} className="flex items-start gap-2 text-sm text-gray-600 dark:text-gray-300">
                    <span className="text-green-500 mt-0.5">•</span>
                    {change}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {CHANGELOG.length > 1 && (
          <div className="px-6 py-3 border-t dark:border-gray-700 flex-shrink-0">
            <button onClick={() => setShowAll(!showAll)}
              className="text-sm text-blue-600 dark:text-blue-400 hover:underline">
              {showAll ? 'Show less' : `View all ${CHANGELOG.length} updates`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}