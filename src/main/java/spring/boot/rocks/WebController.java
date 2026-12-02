package spring.boot.rocks;

import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class WebController {

	@GetMapping({"/userlist"})//, "/", "/login"})
	public String thuserslistrestdashfetch (Model model){
		return "forward:/index.html";
	}
	
	@GetMapping({"/userlist2"})//, "/", "/login"})
	public String thuserslistrestdashfetch2 (Model model){
		return "forward:/index2.html";
	}
	
}
