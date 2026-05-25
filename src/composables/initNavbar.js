export function initNavbar() {
  const handlers = []
  const BREAKPOINT = 1200 //Matches bulma config
  const mq = window.matchMedia(`(min-width: ${BREAKPOINT}px)`) //mq.matches = true Si width > 1200px

  const burgers = Array.from(document.querySelectorAll('.navbar-burger'))
  const dropdownLinks = Array.from(
    document.querySelectorAll('.navbar-item.has-dropdown > .navbar-link'),
  )

  const dropdownItems = Array.from(
    document.querySelectorAll('.navbar-item.has-dropdown .navbar-dropdown .navbar-item'),
  )

  //To close all dropdowns, burgers and menus
  //Default scope is whole document
  const closeAll = (scope = document) => {
    //Close all dropdown in scope
    scope
      .querySelectorAll('.navbar-item.has-dropdown.is-active')
      .forEach((dropDown) => dropDown.classList.remove('is-active'))

    //Reset any active burger in scope
    scope
      .querySelectorAll('.navbar-burger.is-active')
      .forEach((burger) => burger.classList.remove('is-active'))

    //Hide any active navbar menu in scope
    scope
      .querySelectorAll('.navbar-menu.is-active')
      .forEach((navBarMenu) => navBarMenu.classList.remove('is-active'))
  }

  //Handles click on burger : Open/Close the menu
  burgers.forEach((burger) => {
    const onBurgerClick = () => {
      //Get ID and get the target menu element
      const targetId = burger.dataset.target
      const menu = document.getElementById(targetId)

      //If ID is missing or markup broken
      if (!menu) return

      //Toggle active state on burger icon
      //Toggle visibility on menu
      burger.classList.toggle('is-active')
      menu.classList.toggle('is-active')

      //If menu was close by this click, close all dropdowns inside the menu
      if (!menu.classList.contains('is-active')) {
        menu
          .querySelectorAll('.navbar-item.has-dropdown.is-active')
          .forEach((dd) => dd.classList.remove('is-active'))
      }
    }
    burger.addEventListener('click', onBurgerClick) //Register click behavior

    //Store cleanup callback to avoid duplicated listeners/memory leaks
    handlers.push(() => burger.removeEventListener('click', onBurgerClick))
  })

  //Handles click on dropdown
  dropdownLinks.forEach((link) => {
    const onDropdownClick = (e) => {
      e.preventDefault()
      //Find the dropdown wrapper for clicked link
      const dropdown = link.closest('.navbar-item.has-dropdown')

      //If dropdown structure is unexpected
      if (!dropdown) return

      //Limit sibling-closing to the current navbar menu (Avoids having 2 DD's opened at the same time)
      const menu = link.closest('.navbar-menu') || document

      //Close other dropdowns before opening the one clicked
      menu.querySelectorAll('.navbar-item.has-dropdown.is-active').forEach((dd) => {
        if (dd !== dropdown) dd.classList.remove('is-active')
      })

      //Toggle the clicked dropdown
      dropdown.classList.toggle('is-active')
    }
    link.addEventListener('click', onDropdownClick) //Register click behavior

    //Store cleanup callback
    handlers.push(() => link.removeEventListener('click', onDropdownClick))
  })

  // Close a dropdown after selecting one of its items
  dropdownItems.forEach((item) => {
    const onDropdownItemClick = () => {
      const dropdown = item.closest('.navbar-item.has-dropdown')
      if (!dropdown) return
      dropdown.classList.remove('is-active')
    }

    item.addEventListener('click', onDropdownItemClick)

    // Store cleanup callback
    handlers.push(() => item.removeEventListener('click', onDropdownItemClick))
  })

  // Breakpoint transition
  //close navbar state whenever viewport crosses 1200px
  const onBreakpointChange = () => closeAll(document)

  if (typeof mq.addEventListener === 'function') {
    mq.addEventListener('change', onBreakpointChange)
    handlers.push(() => mq.removeEventListener('change', onBreakpointChange))
  }

  return {
    closeAll,
    cleanup: () => handlers.forEach((fn) => fn()),
  }
}
